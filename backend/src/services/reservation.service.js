// Service de reservaciones: el punto más sensible a concurrencia del
// sistema, ya que varios usuarios pueden competir por los últimos cupos de
// un evento al mismo tiempo. Usa operaciones atómicas de MongoDB
// (findOneAndUpdate con condición + $inc) en vez de "leer y luego escribir"
// para evitar la sobreventa de cupos.
import { reservationRepository } from '../repositories/reservation.repository.js';
import { eventRepository } from '../repositories/event.repository.js';
import { ticketService } from './ticket.service.js';
import { mailService } from './mail.service.js';
import { AppError } from '../utils/AppError.js';
import { EVENT_STATUS, RESERVATION_STATUS, ROLES } from '../utils/constants.js';
import { parsePagination, buildPaginatedResponse } from '../utils/pagination.js';

const idOf = (value) => String(value?._id || value);

// Los correos son secundarios: cualquier fallo (síncrono o asíncrono) se registra y nunca afecta la operación.
function notify(send) {
  try {
    Promise.resolve(send()).catch((err) => console.error('[mail] Falló el envío:', err.message));
  } catch (err) {
    console.error('[mail] Falló el envío:', err.message);
  }
}

// Solo el organizador dueño del evento o un admin pueden ver las reservaciones de ese evento.
function assertEventOwnerOrAdmin(event, user) {
  if (user.role !== ROLES.ADMIN && idOf(event.organizer) !== idOf(user._id)) {
    throw AppError.forbidden('Solo el organizador del evento o un administrador puede ver sus reservaciones');
  }
}

export const reservationService = {
  /**
   * Crea una reservación sin riesgo de sobreventa:
   * 1) valida reglas de negocio con mensajes claros,
   * 2) descuenta los espacios con UNA operación atómica de MongoDB (condición + $inc),
   * 3) registra la reservación; si ese paso falla, compensa devolviendo los espacios.
   */
  async create({ eventId, quantity = 1 }, currentUser) {
    const event = await eventRepository.findById(eventId, { populate: false });
    if (!event) throw AppError.notFound('Evento no encontrado');

    if (event.status !== EVENT_STATUS.PUBLISHED) {
      throw AppError.badRequest('El evento no está disponible para reservaciones');
    }
    if (event.date <= new Date()) {
      throw AppError.badRequest('El evento ya inició o finalizó, no admite más reservaciones');
    }

    const existing = await reservationRepository.findActiveByEventAndUser(event._id, currentUser._id);
    if (existing) throw AppError.conflict('Ya tienes una reservación activa para este evento');

    // Descuento atómico: si dos usuarios compiten por el último cupo, solo uno obtiene el documento.
    const updatedEvent = await eventRepository.reserveSpots(event._id, quantity);
    if (!updatedEvent) {
      // Se vuelve a consultar solo para dar un mensaje preciso (el descuento ya fue rechazado de forma segura).
      const fresh = await eventRepository.findById(event._id, { populate: false });
      if (!fresh || fresh.status !== EVENT_STATUS.PUBLISHED || fresh.date <= new Date()) {
        throw AppError.badRequest('El evento ya no está disponible para reservaciones');
      }
      throw AppError.conflict(
        fresh.availableSpots === 0
          ? 'El evento está agotado, no quedan espacios disponibles'
          : `No hay suficientes espacios disponibles (quedan ${fresh.availableSpots})`
      );
    }

    let reservation;
    try {
      reservation = await reservationRepository.create({
        event: updatedEvent._id,
        user: currentUser._id,
        quantity,
        unitPrice: updatedEvent.price,
        totalPrice: updatedEvent.price * quantity,
        currency: updatedEvent.currency,
      });
    } catch (err) {
      // Compensación: si no se pudo registrar la reservación, los espacios descontados se devuelven.
      await eventRepository.releaseSpots(event._id, quantity);
      // Índice único parcial: dos peticiones simultáneas del mismo usuario para el mismo evento.
      if (err.code === 11000 && err.keyPattern?.event && err.keyPattern?.user) {
        throw AppError.conflict('Ya tienes una reservación activa para este evento');
      }
      throw err;
    }

    // Entradas digitales con QR (una por espacio). Si falla la emisión se deshace todo para no dejar
    // reservaciones sin entradas ni espacios descontados.
    let tickets;
    try {
      tickets = await ticketService.issueForReservation(reservation);
    } catch (err) {
      await ticketService.discardForReservation(reservation._id);
      await reservationRepository.deleteById(reservation._id);
      await eventRepository.releaseSpots(event._id, quantity);
      throw err;
    }

    // Correo de confirmación sin esperar al proveedor: un fallo de envío nunca afecta la reservación.
    notify(() => mailService.sendReservationConfirmation(currentUser, updatedEvent, reservation, tickets));
    return { reservation, tickets };
  },

  /** Lista las reservaciones del usuario autenticado ("Mis reservaciones"). */
  async listMine(query = {}, currentUser) {
    const { page, limit, skip } = parsePagination(query, { defaultLimit: 10, maxLimit: 50 });
    const filter = { user: currentUser._id };
    if (query.status) filter.status = query.status;

    const { items, total } = await reservationRepository.findPaginated({
      filter,
      skip,
      limit,
      populate: ['event'],
    });
    return buildPaginatedResponse({ items, total, page, limit });
  },

  /** Lista las reservaciones de un evento específico; solo el organizador dueño o un admin pueden verlas. */
  async listByEvent(eventId, query = {}, currentUser) {
    const event = await eventRepository.findById(eventId, { populate: false });
    if (!event) throw AppError.notFound('Evento no encontrado');
    assertEventOwnerOrAdmin(event, currentUser);

    const { page, limit, skip } = parsePagination(query, { defaultLimit: 10, maxLimit: 50 });
    const filter = { event: event._id };
    if (query.status) filter.status = query.status;

    const { items, total } = await reservationRepository.findPaginated({
      filter,
      skip,
      limit,
      populate: ['user'],
    });
    return buildPaginatedResponse({ items, total, page, limit });
  },

  /** Obtiene una reservación puntual; visible para su dueño, el organizador del evento o un admin. */
  async getOne(id, currentUser) {
    const reservation = await reservationRepository.findById(id);
    if (!reservation) throw AppError.notFound('Reservación no encontrada');

    const isOwner = idOf(reservation.user) === idOf(currentUser._id);
    const isEventOrganizer = idOf(reservation.event?.organizer) === idOf(currentUser._id);
    if (!isOwner && !isEventOrganizer && currentUser.role !== ROLES.ADMIN) {
      throw AppError.forbidden('No tienes permisos para ver esta reservación');
    }
    return reservation;
  },

  /**
   * Cancela una reservación (solo antes de que inicie el evento) y devuelve los espacios al evento.
   * El cambio de estado es atómico: una doble cancelación nunca devuelve los espacios dos veces.
   */
  async cancel(id, currentUser) {
    const reservation = await reservationRepository.findById(id, { populate: false });
    if (!reservation) throw AppError.notFound('Reservación no encontrada');

    const isOwner = idOf(reservation.user) === idOf(currentUser._id);
    if (!isOwner && currentUser.role !== ROLES.ADMIN) {
      throw AppError.forbidden('Solo puedes cancelar tus propias reservaciones');
    }
    if (reservation.status === RESERVATION_STATUS.CANCELLED) {
      throw AppError.conflict('La reservación ya se encuentra cancelada');
    }

    const event = await eventRepository.findById(reservation.event, { populate: false });
    if (event && event.date <= new Date()) {
      throw AppError.badRequest('No se puede cancelar una reservación una vez que el evento ya inició');
    }
    if (await ticketService.hasUsedForReservation(reservation._id)) {
      throw AppError.conflict('No se puede cancelar: ya se utilizó al menos una entrada de esta reservación');
    }

    const cancelled = await reservationRepository.markCancelled(reservation._id, currentUser._id);
    if (!cancelled) throw AppError.conflict('La reservación ya fue cancelada');

    // Solo quien ganó la cancelación llega aquí: se invalidan las entradas y los espacios se devuelven una vez.
    await ticketService.invalidateForReservation(reservation._id);
    await eventRepository.releaseSpots(reservation.event, reservation.quantity);

    // Aviso al dueño de la reservación (aunque la haya cancelado un administrador).
    if (cancelled.user?.email) {
      notify(() =>
        mailService.sendReservationCancelled(cancelled.user, cancelled.event, cancelled, {
          cancelledByAdmin: !isOwner,
        })
      );
    }
    return cancelled;
  },
};
