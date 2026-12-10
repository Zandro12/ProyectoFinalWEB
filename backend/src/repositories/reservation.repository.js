import { Reservation } from '../models/Reservation.js';
import { RESERVATION_STATUS } from '../utils/constants.js';

const POPULATE_EVENT = {
  path: 'event',
  select: 'title slug date endDate location modality imageUrl price currency status organizer availableSpots capacity',
};
const POPULATE_USER = { path: 'user', select: 'name email avatar' };

// Repository: acceso a datos de la colección Reservation. Incluye la cancelación atómica
// que evita devolver cupos dos veces si llegan solicitudes de cancelación simultáneas.
export const reservationRepository = {
  create: async (data) => {
    const reservation = await Reservation.create(data);
    return reservation.populate(POPULATE_EVENT);
  },

  findById: (id, { populate = true } = {}) => {
    const q = Reservation.findById(id);
    return populate ? q.populate(POPULATE_EVENT).populate(POPULATE_USER) : q;
  },

  deleteById: (id) => Reservation.findByIdAndDelete(id),

  // Verifica si el usuario ya tiene una reservación confirmada para ese evento (evita duplicados).
  findActiveByEventAndUser: (eventId, userId) =>
    Reservation.findOne({ event: eventId, user: userId, status: RESERVATION_STATUS.CONFIRMED }),

  /**
   * Cancela de forma ATÓMICA solo si sigue confirmada. Si dos peticiones intentan cancelar la misma
   * reservación, solo una obtiene el documento; la otra recibe null (así no se devuelven cupos dos veces).
   */
  markCancelled: (id, cancelledBy) =>
    Reservation.findOneAndUpdate(
      { _id: id, status: RESERVATION_STATUS.CONFIRMED },
      { $set: { status: RESERVATION_STATUS.CANCELLED, cancelledAt: new Date(), cancelledBy } },
      { returnDocument: 'after' }
    )
      .populate(POPULATE_EVENT)
      .populate(POPULATE_USER),

  // Lista reservaciones paginadas; `populate` permite elegir si se resuelven event y/o user.
  async findPaginated({ filter = {}, sort = { createdAt: -1 }, skip = 0, limit = 10, populate = ['event'] }) {
    let query = Reservation.find(filter).sort(sort).skip(skip).limit(limit);
    if (populate.includes('event')) query = query.populate(POPULATE_EVENT);
    if (populate.includes('user')) query = query.populate(POPULATE_USER);
    const [items, total] = await Promise.all([query, Reservation.countDocuments(filter)]);
    return { items, total };
  },
};
