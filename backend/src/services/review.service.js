import { reviewRepository } from '../repositories/review.repository.js';
import { eventRepository } from '../repositories/event.repository.js';
import { reservationRepository } from '../repositories/reservation.repository.js';
import { AppError } from '../utils/AppError.js';
import { EVENT_STATUS, ROLES } from '../utils/constants.js';
import { escapeRegex, parsePagination, buildPaginatedResponse } from '../utils/pagination.js';

const idOf = (value) => String(value?._id || value);

const SORTS = {
  recent: { createdAt: -1 },
  highest: { rating: -1, createdAt: -1 },
  lowest: { rating: 1, createdAt: -1 },
};

// Un evento en borrador solo lo ven su organizador y los administradores.
async function getVisibleEvent(eventId, currentUser) {
  const event = await eventRepository.findById(eventId, { populate: false });
  if (!event) throw AppError.notFound('Evento no encontrado');
  if (event.status === EVENT_STATUS.DRAFT) {
    const isAdmin = currentUser?.role === ROLES.ADMIN;
    const isOwner = currentUser && idOf(event.organizer) === idOf(currentUser._id);
    if (!isAdmin && !isOwner) throw AppError.notFound('Evento no encontrado');
  }
  return event;
}

/**
 * Recalcula averageRating y ratingsCount del evento con una agregación de MongoDB ($avg y $sum)
 * sobre las reseñas visibles. Se invoca tras crear, editar, eliminar o moderar una reseña.
 *
 * Como varias reseñas pueden llegar a la vez, un recálculo podría leer datos viejos y guardarlos después
 * de otro más reciente. Por eso, tras guardar se vuelve a agregar y, si el resultado cambió, se repite:
 * así el valor guardado siempre converge con las reseñas reales.
 */
const MAX_RECALC_ATTEMPTS = 5;

async function recalculateEventRating(eventId) {
  let stats = await reviewRepository.statsForEvent(eventId);
  for (let attempt = 0; attempt < MAX_RECALC_ATTEMPTS; attempt += 1) {
    await eventRepository.setRatingStats(eventId, stats);
    const check = await reviewRepository.statsForEvent(eventId);
    if (check.averageRating === stats.averageRating && check.ratingsCount === stats.ratingsCount) break;
    stats = check;
  }
  return { averageRating: stats.averageRating, ratingsCount: stats.ratingsCount };
}

export const reviewService = {
  async create({ eventId, rating, comment = '' }, currentUser) {
    const event = await getVisibleEvent(eventId, currentUser);

    // Regla de negocio: solo puede calificar quien tiene una reservación confirmada en el evento.
    const reservation = await reservationRepository.findActiveByEventAndUser(event._id, currentUser._id);
    if (!reservation) {
      throw AppError.forbidden('Solo puedes calificar eventos en los que tienes una reservación confirmada');
    }

    const existing = await reviewRepository.findByEventAndUser(event._id, currentUser._id);
    if (existing) {
      throw AppError.conflict('Ya publicaste una reseña para este evento; edítala en lugar de crear otra');
    }

    let review;
    try {
      review = await reviewRepository.create({ event: event._id, user: currentUser._id, rating, comment });
    } catch (err) {
      // Índice único { event, user }: dos peticiones simultáneas del mismo usuario.
      if (err.code === 11000) {
        throw AppError.conflict('Ya publicaste una reseña para este evento; edítala en lugar de crear otra');
      }
      throw err;
    }

    await recalculateEventRating(event._id);
    return review;
  },

  async update(id, data, currentUser) {
    const review = await reviewRepository.findById(id);
    if (!review) throw AppError.notFound('Reseña no encontrada');
    if (idOf(review.user) !== idOf(currentUser._id)) {
      throw AppError.forbidden('Solo puedes editar tus propias reseñas');
    }

    if (data.rating !== undefined) review.rating = data.rating;
    if (data.comment !== undefined) review.comment = data.comment;
    await review.save();

    await recalculateEventRating(review.event);
    return reviewRepository.findByIdPopulated(review._id);
  },

  async remove(id, currentUser) {
    const review = await reviewRepository.findById(id);
    if (!review) throw AppError.notFound('Reseña no encontrada');

    const isOwner = idOf(review.user) === idOf(currentUser._id);
    if (!isOwner && currentUser.role !== ROLES.ADMIN) {
      throw AppError.forbidden('Solo puedes eliminar tus propias reseñas');
    }

    await reviewRepository.deleteById(review._id);
    await recalculateEventRating(review.event);
  },

  async listByEvent(eventId, query = {}, currentUser = null) {
    const event = await getVisibleEvent(eventId, currentUser);
    const { page, limit, skip } = parsePagination(query, { defaultLimit: 10, maxLimit: 50 });

    const filter = { event: event._id, isHidden: false };
    if (query.rating) filter.rating = query.rating;

    const [{ items, total }, summary] = await Promise.all([
      reviewRepository.findPaginated({ filter, sort: SORTS[query.sort] || SORTS.recent, skip, limit }),
      reviewRepository.statsForEvent(event._id),
    ]);

    // Datos pensados para la interfaz: la reseña propia (aunque esté oculta) y si puede publicar una.
    let myReview = null;
    let canReview = false;
    if (currentUser) {
      myReview = await reviewRepository.findByEventAndUser(event._id, currentUser._id);
      if (!myReview && currentUser.role === ROLES.ATTENDEE) {
        canReview = Boolean(
          await reservationRepository.findActiveByEventAndUser(event._id, currentUser._id)
        );
      }
    }

    return { ...buildPaginatedResponse({ items, total, page, limit }), summary, myReview, canReview };
  },

  async listMine(query = {}, currentUser) {
    const { page, limit, skip } = parsePagination(query, { defaultLimit: 10, maxLimit: 50 });
    const { items, total } = await reviewRepository.findPaginated({
      filter: { user: currentUser._id },
      skip,
      limit,
    });
    return buildPaginatedResponse({ items, total, page, limit });
  },

  // Cola de moderación (admin): incluye reseñas visibles y ocultas, con correo del autor.
  async listForModeration(query = {}) {
    const { page, limit, skip } = parsePagination(query, { defaultLimit: 10, maxLimit: 50 });
    const filter = {};
    if (query.status === 'visible') filter.isHidden = false;
    if (query.status === 'hidden') filter.isHidden = true;
    if (query.event) filter.event = query.event;
    if (query.rating) filter.rating = query.rating;
    if (query.withComment === true) filter.comment = { $ne: '' };
    if (query.search) filter.comment = new RegExp(escapeRegex(query.search), 'i');

    const { items, total } = await reviewRepository.findPaginated({
      filter,
      skip,
      limit,
      populate: 'admin',
    });
    return buildPaginatedResponse({ items, total, page, limit });
  },

  async moderate(id, { isHidden, reason }, currentUser) {
    const exists = await reviewRepository.findById(id);
    if (!exists) throw AppError.notFound('Reseña no encontrada');

    const review = await reviewRepository.setHidden(id, {
      isHidden,
      reason,
      moderatorId: currentUser._id,
    });
    await recalculateEventRating(review.event._id || review.event);
    return review;
  },
};
