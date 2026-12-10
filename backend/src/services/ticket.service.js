// Service de entradas digitales (tickets): genera un código QR único y
// firmado por cada espacio reservado, y controla el check-in en puerta
// (validación/consumo de la entrada) evitando que se use dos veces.
import QRCode from 'qrcode';
import { ticketRepository } from '../repositories/ticket.repository.js';
import { AppError } from '../utils/AppError.js';
import { ROLES, TICKET_STATUS } from '../utils/constants.js';
import { buildTicketPayload, parseTicketPayload } from '../utils/ticketToken.js';
import { parsePagination, buildPaginatedResponse } from '../utils/pagination.js';
import { Ticket } from '../models/Ticket.js';

const idOf = (value) => String(value?._id || value);

// Solo el organizador dueño del evento o un admin pueden validar/hacer check-in de sus entradas.
function assertEventOwnerOrAdmin(event, user) {
  if (user.role !== ROLES.ADMIN && idOf(event?.organizer) !== idOf(user._id)) {
    throw AppError.forbidden('Solo el organizador del evento o un administrador puede validar sus entradas');
  }
}

// Genera la imagen del QR (como data URL base64) a partir del payload firmado del ticket.
async function buildQrDataUrl(payload) {
  return QRCode.toDataURL(payload, { errorCorrectionLevel: 'M', margin: 2, width: 320 });
}

export const ticketService = {
  /**
   * Emite una entrada digital por cada espacio de una reservación confirmada.
   * Cada entrada lleva su propio QR firmado, de modo que cada persona puede ingresar una sola vez.
   */
  async issueForReservation(reservation) {
    const docs = [];
    for (let seat = 1; seat <= reservation.quantity; seat += 1) {
      const ticket = new Ticket({
        reservation: reservation._id,
        event: reservation.event?._id || reservation.event,
        attendee: reservation.user?._id || reservation.user,
        seat,
        payload: 'pendiente',
        qrDataUrl: 'pendiente',
      });
      ticket.payload = buildTicketPayload(ticket.ticketCode);
      ticket.qrDataUrl = await buildQrDataUrl(ticket.payload);
      docs.push(ticket);
    }
    return ticketRepository.insertMany(docs);
  },

  // Quita las entradas emitidas si la reservación no pudo completarse (compensación).
  discardForReservation: (reservationId) => ticketRepository.deleteByReservation(reservationId),

  // Invalida las entradas vigentes de una reservación cancelada.
  invalidateForReservation: (reservationId) => ticketRepository.cancelByReservation(reservationId),

  // Invalida las entradas vigentes de un evento cancelado.
  invalidateForEvent: (eventId) => ticketRepository.cancelByEvent(eventId),

  // Indica si al menos una entrada de la reservación ya fue usada (bloquea la cancelación).
  hasUsedForReservation: (reservationId) => ticketRepository.hasUsedForReservation(reservationId),

  /** Lista las entradas del usuario autenticado ("Mis entradas"). */
  async listMine(query = {}, currentUser) {
    const { page, limit, skip } = parsePagination(query, { defaultLimit: 12, maxLimit: 50 });
    const filter = { attendee: currentUser._id };
    if (query.status) filter.status = query.status;
    if (query.reservation) filter.reservation = query.reservation;

    const { items, total } = await ticketRepository.findPaginated({ filter, skip, limit });
    return buildPaginatedResponse({ items, total, page, limit });
  },

  /** Obtiene una entrada por id o código; visible para su dueño, el organizador del evento o un admin. */
  async getOne(idOrCode, currentUser) {
    const ticket = await ticketRepository.findByIdOrCode(idOrCode);
    if (!ticket) throw AppError.notFound('Entrada no encontrada');

    const isOwner = idOf(ticket.attendee) === idOf(currentUser._id);
    const isEventOrganizer = idOf(ticket.event?.organizer) === idOf(currentUser._id);
    if (!isOwner && !isEventOrganizer && currentUser.role !== ROLES.ADMIN) {
      throw AppError.forbidden('No tienes permisos para ver esta entrada');
    }
    return ticket;
  },

  /**
   * Check-in en puerta: verifica el QR, comprueba que quien valida es el organizador del evento (o admin)
   * y consume la entrada con una operación atómica para que no pueda usarse dos veces.
   */
  async validate({ code, eventId }, currentUser) {
    const parsed = parseTicketPayload(code);
    if (!parsed) throw AppError.badRequest('Código QR inválido o alterado');

    const ticket = await ticketRepository.findByCode(parsed.ticketCode);
    if (!ticket) throw AppError.notFound('La entrada no existe');

    assertEventOwnerOrAdmin(ticket.event, currentUser);

    if (eventId && idOf(ticket.event) !== String(eventId)) {
      throw AppError.badRequest('La entrada pertenece a otro evento');
    }
    if (ticket.status === TICKET_STATUS.CANCELLED) {
      throw AppError.conflict('La entrada fue cancelada y ya no es válida');
    }

    const consumed = await ticketRepository.consume(parsed.ticketCode, currentUser._id);
    if (!consumed) {
      // Otra validación ganó la carrera (o ya estaba usada): se informa cuándo se utilizó.
      const current = await ticketRepository.findByCode(parsed.ticketCode);
      if (current?.status === TICKET_STATUS.USED) {
        const when = current.usedAt ? current.usedAt.toISOString() : 'anteriormente';
        throw AppError.conflict(`La entrada ya fue utilizada (${when})`);
      }
      throw AppError.conflict('La entrada ya no es válida');
    }
    return consumed;
  },
};
