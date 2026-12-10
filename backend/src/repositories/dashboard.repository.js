import mongoose from 'mongoose';
import { Event } from '../models/Event.js';
import { Reservation } from '../models/Reservation.js';
import { User } from '../models/User.js';
import { Review } from '../models/Review.js';
import { EVENT_STATUS, RESERVATION_STATUS } from '../utils/constants.js';

// Eventos que cuentan para la ocupación: publicados y finalizados (se excluyen borradores y cancelados).
const OCCUPANCY_STATUSES = [EVENT_STATUS.PUBLISHED, EVENT_STATUS.COMPLETED];

const toObjectId = (id) => new mongoose.Types.ObjectId(String(id));

const EVENT_SUMMARY_FIELDS = {
  title: 1,
  slug: 1,
  date: 1,
  location: 1,
  imageUrl: 1,
  status: 1,
  capacity: 1,
  availableSpots: 1,
  price: 1,
  currency: 1,
  averageRating: 1,
  ratingsCount: 1,
};

// Repository para las métricas del dashboard (organizador y admin). Usa agregaciones de Mongo
// con $facet para calcular varios indicadores en una sola consulta en vez de múltiples round-trips.
export const dashboardRepository = {
  toObjectId,

  /**
   * Resumen de eventos con UNA agregación ($facet): conteo por estado, eventos activos y espacios libres,
   * capacidad/ocupación global, próximos eventos y eventos con su ocupación.
   */
  async eventsOverview({ match = {}, now = new Date(), eventsLimit = 10 }) {
    const active = { status: EVENT_STATUS.PUBLISHED, date: { $gt: now } };
    const [result] = await Event.aggregate([
      { $match: match },
      {
        $facet: {
          byStatus: [{ $group: { _id: '$status', count: { $sum: 1 } } }],
          active: [
            { $match: active },
            { $group: { _id: null, count: { $sum: 1 }, availableSpots: { $sum: '$availableSpots' } } },
          ],
          occupancy: [
            { $match: { status: { $in: OCCUPANCY_STATUSES } } },
            { $group: { _id: null, capacity: { $sum: '$capacity' }, available: { $sum: '$availableSpots' } } },
          ],
          upcoming: [
            { $match: active },
            { $sort: { date: 1 } },
            { $limit: 5 },
            { $project: EVENT_SUMMARY_FIELDS },
          ],
          perEvent: [
            { $match: { status: { $in: OCCUPANCY_STATUSES } } },
            { $sort: { date: -1 } },
            { $limit: eventsLimit },
            { $project: EVENT_SUMMARY_FIELDS },
          ],
        },
      },
    ]);
    return result;
  },

  // IDs de eventos que cumplen el filtro (ej: todos los de un organizador), para usarlos en otras consultas.
  eventIds: (match = {}) => Event.find(match).distinct('_id'),

  /**
   * Resumen de reservaciones con UNA agregación ($facet): totales por estado (cantidad, espacios y monto),
   * ingresos estimados por moneda (solo confirmadas) y serie diaria de las confirmadas recientes.
   * `eventIds` en null significa toda la plataforma.
   */
  async reservationsOverview({ eventIds = null, since, timezone }) {
    const match = eventIds ? { event: { $in: eventIds } } : {};
    const [result] = await Reservation.aggregate([
      { $match: match },
      {
        $facet: {
          byStatus: [
            {
              $group: {
                _id: '$status',
                count: { $sum: 1 },
                spots: { $sum: '$quantity' },
                amount: { $sum: '$totalPrice' },
              },
            },
          ],
          revenue: [
            { $match: { status: RESERVATION_STATUS.CONFIRMED } },
            { $group: { _id: '$currency', amount: { $sum: '$totalPrice' } } },
            { $sort: { _id: 1 } },
          ],
          series: [
            { $match: { status: RESERVATION_STATUS.CONFIRMED, createdAt: { $gte: since } } },
            {
              $group: {
                _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone } },
                reservations: { $sum: 1 },
                spots: { $sum: '$quantity' },
                revenue: { $sum: '$totalPrice' },
              },
            },
            { $sort: { _id: 1 } },
          ],
        },
      },
    ]);
    return result;
  },

  // Reservaciones confirmadas, espacios e ingresos agrupados por evento (para los eventos indicados).
  perEventReservationStats: (eventIds) =>
    Reservation.aggregate([
      { $match: { event: { $in: eventIds }, status: RESERVATION_STATUS.CONFIRMED } },
      {
        $group: {
          _id: '$event',
          reservations: { $sum: 1 },
          spots: { $sum: '$quantity' },
          revenue: { $sum: '$totalPrice' },
        },
      },
    ]),

  // ---------- Administración ----------

  // Conteo de usuarios por rol (attendee/organizer/admin), distinguiendo activos de inactivos.
  async usersOverview() {
    const [result] = await User.aggregate([
      {
        $facet: {
          byRole: [
            {
              $group: {
                _id: '$role',
                total: { $sum: 1 },
                active: { $sum: { $cond: ['$isActive', 1, 0] } },
              },
            },
          ],
        },
      },
    ]);
    return result.byRole;
  },

  // IDs únicos de organizadores que tienen al menos un evento publicado (para métricas de admin).
  organizersWithPublishedEvents: () => Event.find({ status: EVENT_STATUS.PUBLISHED }).distinct('organizer'),

  // Cantidad de eventos por categoría, con el nombre de la categoría ya resuelto ($lookup).
  async platformEventsBreakdown() {
    const [result] = await Event.aggregate([
      {
        $facet: {
          byCategory: [
            { $group: { _id: '$category', count: { $sum: 1 } } },
            { $lookup: { from: 'categories', localField: '_id', foreignField: '_id', as: 'category' } },
            { $unwind: { path: '$category', preserveNullAndEmptyArrays: true } },
            { $project: { _id: 0, categoryId: '$_id', name: { $ifNull: ['$category.name', 'Sin categoría'] }, count: 1 } },
            { $sort: { count: -1, name: 1 } },
          ],
        },
      },
    ]);
    return result.byCategory;
  },

  // Resumen de reseñas para el panel admin: conteos, promedio, y últimas reseñas visibles/ocultadas (moderación).
  async reviewsOverview() {
    const [stats] = await Review.aggregate([
      {
        $facet: {
          counts: [
            {
              $group: {
                _id: null,
                total: { $sum: 1 },
                visible: { $sum: { $cond: ['$isHidden', 0, 1] } },
                hidden: { $sum: { $cond: ['$isHidden', 1, 0] } },
              },
            },
          ],
          average: [
            { $match: { isHidden: false } },
            { $group: { _id: null, average: { $avg: '$rating' } } },
          ],
        },
      },
    ]);

    const populate = [
      { path: 'user', select: 'name email' },
      { path: 'event', select: 'title slug' },
    ];
    const [recent, recentlyModerated] = await Promise.all([
      Review.find({ isHidden: false, comment: { $ne: '' } }).sort({ createdAt: -1 }).limit(5).populate(populate),
      Review.find({ isHidden: true }).sort({ hiddenAt: -1 }).limit(5).populate(populate),
    ]);

    return {
      counts: stats.counts[0] || { total: 0, visible: 0, hidden: 0 },
      average: stats.average[0]?.average ?? 0,
      recent,
      recentlyModerated,
    };
  },

  // Listado administrativo de eventos con organizador y categoría, paginado por agregación.
  async listEvents({ match, skip, limit }) {
    const [result] = await Event.aggregate([
      { $match: match },
      { $sort: { date: -1, _id: 1 } },
      {
        $facet: {
          items: [
            { $skip: skip },
            { $limit: limit },
            { $lookup: { from: 'users', localField: 'organizer', foreignField: '_id', as: 'organizer' } },
            { $unwind: { path: '$organizer', preserveNullAndEmptyArrays: true } },
            { $lookup: { from: 'categories', localField: 'category', foreignField: '_id', as: 'category' } },
            { $unwind: { path: '$category', preserveNullAndEmptyArrays: true } },
            {
              $project: {
                ...EVENT_SUMMARY_FIELDS,
                endDate: 1,
                modality: 1,
                createdAt: 1,
                organizer: { _id: 1, name: 1, email: 1 },
                category: { _id: 1, name: 1 },
              },
            },
          ],
          total: [{ $count: 'n' }],
        },
      },
    ]);
    return { items: result.items, total: result.total[0]?.n || 0 };
  },

  // Listado administrativo de reservaciones, paginado, con datos del evento y del usuario resueltos.
  async listReservations({ filter, skip, limit }) {
    const [items, total] = await Promise.all([
      Reservation.find(filter)
        .sort({ createdAt: -1, _id: 1 })
        .skip(skip)
        .limit(limit)
        .populate({ path: 'event', select: 'title slug date status organizer' })
        .populate({ path: 'user', select: 'name email' }),
      Reservation.countDocuments(filter),
    ]);
    return { items, total };
  },
};
