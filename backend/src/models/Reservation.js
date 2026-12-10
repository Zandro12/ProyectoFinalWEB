import crypto from 'node:crypto';
import mongoose from 'mongoose';
import {
  RESERVATION_STATUS,
  RESERVATION_STATUS_VALUES,
  MAX_SPOTS_PER_RESERVATION,
} from '../utils/constants.js';

// Alfabeto sin caracteres ambiguos (0/O, 1/I). Son 32 símbolos, por lo que no hay sesgo al usar módulo.
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

// Genera un código legible tipo "RES-XXXXXXXX" usando bytes criptográficamente aleatorios.
function generateReservationCode() {
  const bytes = crypto.randomBytes(8);
  let code = '';
  for (const byte of bytes) code += CODE_ALPHABET[byte % CODE_ALPHABET.length];
  return `RES-${code}`;
}

/**
 * Reserva de uno o más cupos de un evento por parte de un asistente.
 * Guarda el precio congelado al momento de reservar y controla su propio
 * ciclo de vida (confirmada/cancelada) para la emisión de entradas (Ticket).
 */
const reservationSchema = new mongoose.Schema(
  {
    // Código único legible de la reservación (base para la entrada digital del Commit 12).
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      default: generateReservationCode,
    },
    event: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Event',
      required: [true, 'El evento es obligatorio'],
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'El usuario es obligatorio'],
    },
    quantity: {
      type: Number,
      required: [true, 'La cantidad de espacios es obligatoria'],
      min: [1, 'Debes reservar al menos 1 espacio'],
      max: [MAX_SPOTS_PER_RESERVATION, `Máximo ${MAX_SPOTS_PER_RESERVATION} espacios por reservación`],
      validate: { validator: Number.isInteger, message: 'La cantidad debe ser un número entero' },
    },
    // Se guarda el precio vigente al reservar para no alterar el historial si el evento cambia de precio.
    unitPrice: { type: Number, required: true, min: 0, default: 0 },
    totalPrice: { type: Number, required: true, min: 0, default: 0 },
    currency: { type: String, trim: true, uppercase: true, default: 'CRC' },
    status: {
      type: String,
      enum: RESERVATION_STATUS_VALUES,
      default: RESERVATION_STATUS.CONFIRMED,
    },
    // Marca de que ya se envió el recordatorio del evento (evita enviarlo dos veces).
    reminderSentAt: { type: Date, default: null },
    cancelledAt: { type: Date, default: null },
    cancelledBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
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

// Historial del usuario (más recientes primero).
reservationSchema.index({ user: 1, createdAt: -1 });
// Reservaciones de un evento filtradas por estado (panel del organizador y dashboards).
reservationSchema.index({ event: 1, status: 1, createdAt: -1 });
// Búsqueda de reservaciones confirmadas pendientes de recordatorio (cron job).
reservationSchema.index({ event: 1, status: 1, reminderSentAt: 1 });
// Una sola reservación ACTIVA por usuario y evento. Es parcial para permitir volver a reservar tras cancelar.
reservationSchema.index(
  { event: 1, user: 1 },
  { unique: true, partialFilterExpression: { status: RESERVATION_STATUS.CONFIRMED } }
);

export const Reservation = mongoose.model('Reservation', reservationSchema);
