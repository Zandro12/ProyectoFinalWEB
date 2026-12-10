// Service de eventos: CRUD, filtros de búsqueda/listado y el ciclo de vida
// draft → published → cancelled. La lógica de "reservar un cupo" (con
// control de concurrencia) vive en reservation.service.js, no aquí.
import mongoose from 'mongoose';
import { eventRepository } from '../repositories/event.repository.js';
import { categoryRepository } from '../repositories/category.repository.js';
import { storageService } from './storage.service.js';
import { ticketService } from './ticket.service.js';
import { AppError } from '../utils/AppError.js';
import { EVENT_STATUS, ROLES } from '../utils/constants.js';
import { escapeRegex, parsePagination, buildPaginatedResponse } from '../utils/pagination.js';

const SORT_FIELDS = ['date', 'createdAt', 'price', 'availableSpots', 'averageRating'];

// RBAC a nivel de recurso: solo el organizador dueño del evento o un admin pueden modificarlo/eliminarlo.
function assertOwnerOrAdmin(event, user) {
  const organizerId = event.organizer?._id || event.organizer;
  const isOwner = String(organizerId) === String(user._id);
  if (!isOwner && user.role !== ROLES.ADMIN) {
    throw AppError.forbidden('Solo el organizador responsable o un administrador puede modificar este evento');
  }
}

// Acepta id o slug de categoría y valida que exista y esté activa antes de asignarla a un evento.
async function resolveCategoryId(categoryInput) {
  const category = await categoryRepository.findByIdOrSlug(categoryInput);
  if (!category || !category.isActive) {
    throw AppError.badRequest('La categoría seleccionada no existe o está inactiva');
  }
  return category._id;
}

export const eventService = {
  /**
   * Lista eventos con filtros combinables (organizador, categoría, texto,
   * ubicación, rango de fechas, precio, disponibilidad) y paginación/orden.
   * Un visitante anónimo solo ve eventos publicados; el dueño o un admin
   * pueden ver también sus borradores/cancelados.
   */
  async list(query = {}, currentUser = null, { forceOrganizerId = null } = {}) {
    const { page, limit, skip } = parsePagination(query, { defaultLimit: 12, maxLimit: 60 });
    const filter = {};

    const organizerId = forceOrganizerId || query.organizer;
    if (organizerId) {
      if (!mongoose.isValidObjectId(organizerId)) {
        throw AppError.badRequest('Identificador de organizador inválido');
      }
      filter.organizer = organizerId;
    }

    const isAdmin = currentUser?.role === ROLES.ADMIN;
    const isViewingOwn =
      currentUser && organizerId && String(organizerId) === String(currentUser._id);

    // Público general solo consulta eventos publicados; admin o dueño pueden filtrar por cualquier estado.
    if (isAdmin || isViewingOwn) {
      if (query.status) filter.status = query.status;
    } else {
      filter.status = EVENT_STATUS.PUBLISHED;
    }

    if (query.category) {
      const cat = await categoryRepository.findByIdOrSlug(query.category);
      if (!cat) {
        return buildPaginatedResponse({ items: [], total: 0, page, limit });
      }
      filter.category = cat._id;
    }

    if (query.location) {
      filter.location = new RegExp(escapeRegex(query.location), 'i');
    }

    if (query.search) {
      const regex = new RegExp(escapeRegex(query.search), 'i');
      filter.$or = [{ title: regex }, { description: regex }, { location: regex }];
    }

    if (query.dateFrom || query.dateTo) {
      filter.date = {};
      if (query.dateFrom) filter.date.$gte = new Date(query.dateFrom);
      if (query.dateTo) filter.date.$lte = new Date(query.dateTo);
    } else if (query.upcoming === true) {
      filter.date = { $gte: new Date() };
    }

    if (query.isFree === true) {
      filter.price = 0;
    } else if (query.minPrice !== undefined || query.maxPrice !== undefined) {
      filter.price = {};
      if (query.minPrice !== undefined) filter.price.$gte = query.minPrice;
      if (query.maxPrice !== undefined) filter.price.$lte = query.maxPrice;
    }

    if (query.onlyAvailable === true) {
      filter.availableSpots = { $gt: 0 };
    }

    const sortField = SORT_FIELDS.includes(query.sortBy) ? query.sortBy : 'date';
    const defaultDir = sortField === 'date' ? 1 : -1;
    const sortDir = query.sortOrder ? (query.sortOrder === 'asc' ? 1 : -1) : defaultDir;

    const { items, total } = await eventRepository.findPaginated({
      filter,
      sort: { [sortField]: sortDir },
      skip,
      limit,
    });

    return buildPaginatedResponse({ items, total, page, limit });
  },

  /** Obtiene un evento por id o slug; los borradores solo son visibles para su dueño o un admin. */
  async getOne(idOrSlug, currentUser = null) {
    const event = await eventRepository.findByIdOrSlug(idOrSlug);
    if (!event) throw AppError.notFound('Evento no encontrado');

    if (event.status === EVENT_STATUS.DRAFT) {
      const isAdmin = currentUser?.role === ROLES.ADMIN;
      const isOwner =
        currentUser && String(event.organizer?._id || event.organizer) === String(currentUser._id);
      if (!isAdmin && !isOwner) throw AppError.notFound('Evento no encontrado');
    }
    return event;
  },

  /**
   * Crea un evento nuevo: valida categoría y fechas, e inicializa
   * availableSpots igual a la capacidad total (nadie ha reservado todavía).
   */
  async create(data, currentUser) {
    const categoryId = await resolveCategoryId(data.category);
    const eventDate = new Date(data.date);
    if (eventDate <= new Date()) {
      throw AppError.badRequest('La fecha del evento debe ser futura');
    }

    let endDate = null;
    if (data.endDate) {
      endDate = new Date(data.endDate);
      if (endDate <= eventDate) {
        throw AppError.badRequest('La fecha de finalización debe ser posterior a la de inicio');
      }
    }

    const status =
      data.status === EVENT_STATUS.PUBLISHED ? EVENT_STATUS.PUBLISHED : EVENT_STATUS.DRAFT;

    return eventRepository.create({
      title: data.title,
      description: data.description,
      category: categoryId,
      imageUrl: data.imageUrl || '',
      imageKey: data.imageKey || '',
      location: data.location,
      modality: data.modality,
      date: eventDate,
      endDate,
      capacity: data.capacity,
      availableSpots: data.capacity,
      price: data.price ?? 0,
      currency: data.currency || 'CRC',
      status,
      organizer: currentUser._id,
    });
  },

  /**
   * Actualiza campos editables de un evento (no se puede editar si está
   * cancelado). Si cambia la capacidad, recalcula availableSpots respetando
   * las reservaciones ya hechas; si cambia la imagen, borra la anterior de R2.
   */
  async update(id, data, currentUser) {
    const event = await eventRepository.findById(id, { populate: false });
    if (!event) throw AppError.notFound('Evento no encontrado');
    assertOwnerOrAdmin(event, currentUser);

    if (event.status === EVENT_STATUS.CANCELLED) {
      throw AppError.badRequest('No se puede editar un evento cancelado');
    }

    if (data.category !== undefined) {
      event.category = await resolveCategoryId(data.category);
    }

    if (data.date !== undefined) {
      const nextDate = new Date(data.date);
      if (nextDate <= new Date()) {
        throw AppError.badRequest('La nueva fecha del evento debe ser futura');
      }
      event.date = nextDate;
    }

    if (data.endDate !== undefined) {
      if (data.endDate === null) {
        event.endDate = null;
      } else {
        const nextEnd = new Date(data.endDate);
        if (nextEnd <= event.date) {
          throw AppError.badRequest('La fecha de finalización debe ser posterior a la de inicio');
        }
        event.endDate = nextEnd;
      }
    }

    // Recalcula espacios disponibles respetando las reservaciones ya realizadas.
    if (data.capacity !== undefined) {
      const reservedCount = event.capacity - event.availableSpots;
      if (data.capacity < reservedCount) {
        throw AppError.badRequest(
          `No puedes reducir la capacidad por debajo de las reservaciones actuales (${reservedCount})`
        );
      }
      event.capacity = data.capacity;
      event.availableSpots = data.capacity - reservedCount;
    }

    // Si se reemplaza la imagen de R2, se elimina el objeto anterior.
    const previousKey = event.imageKey;
    if (data.imageUrl !== undefined) event.imageUrl = data.imageUrl;
    if (data.imageKey !== undefined) event.imageKey = data.imageKey;

    if (data.title !== undefined) event.title = data.title;
    if (data.description !== undefined) event.description = data.description;
    if (data.location !== undefined) event.location = data.location;
    if (data.modality !== undefined) event.modality = data.modality;
    if (data.price !== undefined) event.price = data.price;
    if (data.currency !== undefined) event.currency = data.currency;

    await event.save();

    if (previousKey && data.imageKey !== undefined && previousKey !== event.imageKey) {
      await storageService.deleteObject(previousKey);
    }

    return eventRepository.findById(event._id);
  },

  /** Pasa un evento de borrador a publicado; exige fecha futura y que no esté cancelado. */
  async publish(id, currentUser) {
    const event = await eventRepository.findById(id, { populate: false });
    if (!event) throw AppError.notFound('Evento no encontrado');
    assertOwnerOrAdmin(event, currentUser);

    if (event.status === EVENT_STATUS.CANCELLED) {
      throw AppError.badRequest('Un evento cancelado no puede volver a publicarse');
    }
    if (event.date <= new Date()) {
      throw AppError.badRequest('Actualiza la fecha a una fecha futura antes de publicar el evento');
    }

    event.status = EVENT_STATUS.PUBLISHED;
    await event.save();
    return eventRepository.findById(event._id);
  },

  /**
   * Cancela un evento: marca sus reservaciones confirmadas como canceladas
   * e invalida las entradas/QR emitidas, para que no puedan usarse en el control de acceso.
   */
  async cancel(id, reason = '', currentUser) {
    const event = await eventRepository.findById(id, { populate: false });
    if (!event) throw AppError.notFound('Evento no encontrado');
    assertOwnerOrAdmin(event, currentUser);

    if (event.status === EVENT_STATUS.CANCELLED) {
      throw AppError.badRequest('El evento ya se encuentra cancelado');
    }

    event.status = EVENT_STATUS.CANCELLED;
    event.cancelReason = reason || 'Cancelado por el organizador';
    event.cancelledAt = new Date();
    await event.save();

    // Si existe el modelo Reservation (módulo de reservaciones), cancela reservas activas asociadas.
    const ReservationModel = mongoose.models.Reservation;
    if (ReservationModel) {
      await ReservationModel.updateMany(
        { event: event._id, status: 'confirmed' },
        { $set: { status: 'cancelled', cancelledAt: new Date() } }
      );
    }

    // Las entradas digitales vigentes del evento dejan de ser válidas.
    await ticketService.invalidateForEvent(event._id);

    return eventRepository.findById(event._id);
  },

  /**
   * Elimina definitivamente un evento, solo si nunca tuvo reservaciones
   * (si las tuvo, se debe usar "cancelar" en lugar de borrar). También
   * limpia la imagen asociada en Cloudflare R2.
   */
  async remove(id, currentUser) {
    const event = await eventRepository.findById(id, { populate: false });
    if (!event) throw AppError.notFound('Evento no encontrado');
    assertOwnerOrAdmin(event, currentUser);

    const reservedCount = event.capacity - event.availableSpots;
    const ReservationModel = mongoose.models.Reservation;
    const hasReservations =
      reservedCount > 0 ||
      Boolean(ReservationModel && (await ReservationModel.exists({ event: event._id })));

    if (hasReservations) {
      throw AppError.conflict(
        'No se puede eliminar un evento con reservaciones; utiliza la opción cancelar evento'
      );
    }

    if (event.imageKey) {
      await storageService.deleteObject(event.imageKey);
    }
    await eventRepository.deleteById(event._id);
  },
};
