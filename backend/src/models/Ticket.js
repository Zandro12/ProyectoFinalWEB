import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { TICKET_STATUS, TICKET_STATUS_VALUES } from '../utils/constants.js';

/**
 * Entrada digital con código QR emitida para cada espacio de una reservación.
 * El QR (payload + qrDataUrl) se genera una sola vez al crear la entrada; al
 * validarla en la puerta se marca usedAt/validatedBy para impedir reuso.
 */
const ticketSchema = new mongoose.Schema(
  {
    // Identificador único e impredecible de la entrada (UUID v4).
    ticketCode: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      default: () => crypto.randomUUID(),
    },
    reservation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Reservation',
      required: [true, 'La reservación es obligatoria'],
    },
    event: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Event',
      required: [true, 'El evento es obligatorio'],
    },
    attendee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'El asistente es obligatorio'],
    },
    // Número de la entrada dentro de la reservación (1..quantity). Una entrada por espacio reservado.
    seat: { type: Number, required: true, min: 1 },
    issuedAt: { type: Date, default: Date.now },
    // Contenido firmado que viaja dentro del QR y imagen del QR lista para mostrar (Data URL PNG).
    payload: { type: String, required: true },
    qrDataUrl: { type: String, required: true },
    status: {
      type: String,
      enum: TICKET_STATUS_VALUES,
      default: TICKET_STATUS.VALID,
    },
    usedAt: { type: Date, default: null },
    validatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    cancelledAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      versionKey: false,
      transform: (doc, ret) => {
        delete ret.id;
        return ret;
      },
    },
  }
);

// Una sola entrada por número de espacio dentro de cada reservación.
ticketSchema.index({ reservation: 1, seat: 1 }, { unique: true });
// "Mis entradas" del asistente.
ticketSchema.index({ attendee: 1, createdAt: -1 });
// Consultas por evento y estado (check-in, dashboards y cancelación masiva).
ticketSchema.index({ event: 1, status: 1 });

export const Ticket = mongoose.model('Ticket', ticketSchema);
