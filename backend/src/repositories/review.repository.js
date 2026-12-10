import mongoose from 'mongoose';
import { Review } from '../models/Review.js';

const POPULATE_PUBLIC_USER = { path: 'user', select: 'name avatar' };
const POPULATE_ADMIN_USER = { path: 'user', select: 'name email avatar' };
const POPULATE_EVENT = { path: 'event', select: 'title slug date imageUrl status' };

const toObjectId = (id) => new mongoose.Types.ObjectId(String(id));

// Repository: acceso a datos de la colección Review (reseñas de eventos) y su moderación.
export const reviewRepository = {
  create: async (data) => {
    const review = await Review.create(data);
    return review.populate([POPULATE_PUBLIC_USER, POPULATE_EVENT]);
  },

  findById: (id) => Review.findById(id),

  // `admin: true` incluye el email del autor (solo visible para moderación/admin).
  findByIdPopulated: (id, { admin = false } = {}) =>
    Review.findById(id).populate(admin ? POPULATE_ADMIN_USER : POPULATE_PUBLIC_USER).populate(POPULATE_EVENT),

  // Verifica si el usuario ya reseñó este evento (una reseña por usuario por evento).
  findByEventAndUser: (eventId, userId) =>
    Review.findOne({ event: eventId, user: userId }).populate(POPULATE_PUBLIC_USER),

  deleteById: (id) => Review.findByIdAndDelete(id),

  // Oculta o vuelve a mostrar una reseña (moderación).
  setHidden: (id, { isHidden, reason, moderatorId }) =>
    Review.findByIdAndUpdate(
      id,
      {
        $set: {
          isHidden,
          hiddenAt: isHidden ? new Date() : null,
          hiddenBy: isHidden ? moderatorId : null,
          moderationReason: isHidden ? reason || '' : '',
        },
      },
      { returnDocument: 'after' }
    )
      .populate(POPULATE_ADMIN_USER)
      .populate(POPULATE_EVENT),

  /**
   * Estadísticas de las reseñas VISIBLES de un evento con agregación de MongoDB:
   * promedio ($avg), total ($sum) y distribución por estrellas, todo en una sola consulta ($facet).
   */
  async statsForEvent(eventId) {
    const [result] = await Review.aggregate([
      { $match: { event: toObjectId(eventId), isHidden: false } },
      {
        $facet: {
          overall: [{ $group: { _id: null, average: { $avg: '$rating' }, count: { $sum: 1 } } }],
          byRating: [{ $group: { _id: '$rating', count: { $sum: 1 } } }],
        },
      },
    ]);

    const overall = result?.overall?.[0];
    const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    for (const row of result?.byRating || []) distribution[row._id] = row.count;

    return {
      averageRating: overall ? Math.round(overall.average * 100) / 100 : 0,
      ratingsCount: overall ? overall.count : 0,
      distribution,
    };
  },

  // Lista reseñas paginadas; `populate: 'admin'` revela el email del autor para el panel de moderación.
  async findPaginated({ filter = {}, sort = { createdAt: -1 }, skip = 0, limit = 10, populate = 'public' }) {
    const userPopulate = populate === 'admin' ? POPULATE_ADMIN_USER : POPULATE_PUBLIC_USER;
    const [items, total] = await Promise.all([
      Review.find(filter).populate(userPopulate).populate(POPULATE_EVENT).sort(sort).skip(skip).limit(limit),
      Review.countDocuments(filter),
    ]);
    return { items, total };
  },
};
