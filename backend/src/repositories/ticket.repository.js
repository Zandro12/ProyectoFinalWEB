import mongoose from 'mongoose';
import { Ticket } from '../models/Ticket.js';
import { TICKET_STATUS } from '../utils/constants.js';

const POPULATE_EVENT = {
  path: 'event',
  select: 'title slug date endDate location modality imageUrl status organizer',
};
const POPULATE_ATTENDEE = { path: 'attendee', select: 'name email avatar' };

// Repository: acceso a datos de la colección Ticket (entradas con código QR por cupo reservado).
// Incluye el consumo atómico que impide que una misma entrada se valide dos veces.
export const ticketRepository = {
  // Crea una entrada por cada cupo de la reservación (una reservación de 3 cupos -> 3 tickets).
  insertMany: (docs) => Ticket.insertMany(docs),

  deleteByReservation: (reservationId) => Ticket.deleteMany({ reservation: reservationId }),

  findById: (id) => Ticket.findById(id).populate(POPULATE_EVENT).populate(POPULATE_ATTENDEE),

  // Acepta tanto el ObjectId del ticket como su ticketCode (el valor codificado en el QR).
  findByIdOrCode: (idOrCode) => {
    const q = mongoose.isValidObjectId(idOrCode)
      ? Ticket.findById(idOrCode)
      : Ticket.findOne({ ticketCode: String(idOrCode).toLowerCase() });
    return q.populate(POPULATE_EVENT).populate(POPULATE_ATTENDEE);
  },

  findByCode: (ticketCode) =>
    Ticket.findOne({ ticketCode: String(ticketCode).toLowerCase() })
      .populate(POPULATE_EVENT)
      .populate(POPULATE_ATTENDEE),

  // Útil para saber si una reservación ya tiene al menos una entrada marcada como usada.
  hasUsedForReservation: (reservationId) =>
    Ticket.exists({ reservation: reservationId, status: TICKET_STATUS.USED }),

  /**
   * Consume la entrada de forma ATÓMICA (valid -> used). Si dos personas escanean el mismo QR a la vez,
   * solo una operación encuentra el documento en estado "valid"; la otra recibe null.
   */
  consume: (ticketCode, validatedBy) =>
    Ticket.findOneAndUpdate(
      { ticketCode: String(ticketCode).toLowerCase(), status: TICKET_STATUS.VALID },
      { $set: { status: TICKET_STATUS.USED, usedAt: new Date(), validatedBy } },
      { returnDocument: 'after' }
    )
      .populate(POPULATE_EVENT)
      .populate(POPULATE_ATTENDEE),

  // Invalida las entradas vigentes de una reservación (las ya usadas no se modifican).
  cancelByReservation: (reservationId) =>
    Ticket.updateMany(
      { reservation: reservationId, status: TICKET_STATUS.VALID },
      { $set: { status: TICKET_STATUS.CANCELLED, cancelledAt: new Date() } }
    ),

  // Invalida las entradas vigentes de todo un evento (cancelación del evento).
  cancelByEvent: (eventId) =>
    Ticket.updateMany(
      { event: eventId, status: TICKET_STATUS.VALID },
      { $set: { status: TICKET_STATUS.CANCELLED, cancelledAt: new Date() } }
    ),

  // Lista entradas paginadas (ej: "Mis entradas" del asistente, o entradas de un evento para el organizador).
  async findPaginated({ filter = {}, sort = { createdAt: -1, seat: 1 }, skip = 0, limit = 12 }) {
    const [items, total] = await Promise.all([
      Ticket.find(filter).populate(POPULATE_EVENT).sort(sort).skip(skip).limit(limit),
      Ticket.countDocuments(filter),
    ]);
    return { items, total };
  },
};
