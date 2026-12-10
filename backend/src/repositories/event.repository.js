import mongoose from 'mongoose';
import { Event } from '../models/Event.js';
import { EVENT_STATUS } from '../utils/constants.js';

const DEFAULT_POPULATE = [
  { path: 'category', select: 'name slug icon color isActive' },
  { path: 'organizer', select: 'name email avatar role' },
];

// Repository: acceso a datos de la colección Event. Centraliza el populate de
// categoría/organizador y las operaciones atómicas sobre el control de cupos (availableSpots).
export const eventRepository = {
  // Crea el evento y devuelve ya resueltos la categoría y el organizador.
  create: async (data) => {
    const event = await Event.create(data);
    return event.populate(DEFAULT_POPULATE);
  },

  findById: (id, { populate = true } = {}) => {
    const q = Event.findById(id);
    return populate ? q.populate(DEFAULT_POPULATE) : q;
  },

  // Igual que findById pero acepta también el slug (URL amigable) del evento.
  findByIdOrSlug: (idOrSlug) => {
    const q = mongoose.isValidObjectId(idOrSlug)
      ? Event.findById(idOrSlug)
      : Event.findOne({ slug: String(idOrSlug).toLowerCase() });
    return q.populate(DEFAULT_POPULATE);
  },

  deleteById: (id) => Event.findByIdAndDelete(id),

  /**
   * Descuenta espacios de forma ATÓMICA. La condición y el decremento ocurren en una sola operación
   * de MongoDB, por lo que dos peticiones simultáneas por el último cupo nunca pueden ganar ambas.
   * Devuelve el evento actualizado o null si no cumple (no publicado, ya inició o sin cupo suficiente).
   */
  reserveSpots: (id, quantity) =>
    Event.findOneAndUpdate(
      {
        _id: id,
        status: EVENT_STATUS.PUBLISHED,
        date: { $gt: new Date() },
        availableSpots: { $gte: quantity },
      },
      { $inc: { availableSpots: -quantity } },
      { returnDocument: 'after' }
    ),

  // Guarda el promedio y la cantidad de calificaciones calculados con la agregación de reseñas.
  setRatingStats: (id, { averageRating, ratingsCount }) =>
    Event.updateOne({ _id: id }, { $set: { averageRating, ratingsCount } }),

  // Devuelve espacios al evento (cancelación de reservación o compensación de un error) de forma atómica.
  releaseSpots: (id, quantity) =>
    Event.updateOne({ _id: id }, { $inc: { availableSpots: quantity } }),

  // Lista eventos con paginación y filtros (categoría, búsqueda, rango de fechas, etc.).
  async findPaginated({ filter = {}, sort = { date: 1 }, skip = 0, limit = 12 }) {
    const [items, total] = await Promise.all([
      Event.find(filter).populate(DEFAULT_POPULATE).sort(sort).skip(skip).limit(limit),
      Event.countDocuments(filter),
    ]);
    return { items, total };
  },
};
