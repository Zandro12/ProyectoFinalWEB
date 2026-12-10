import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { EVENT_STATUS, EVENT_STATUS_VALUES, EVENT_MODALITY, EVENT_MODALITY_VALUES } from '../utils/constants.js';
import { slugify } from '../utils/pagination.js';

/**
 * Evento publicable por un organizador. Controla su propio cupo (availableSpots)
 * de forma atómica para evitar sobreventa en reservas concurrentes, y mantiene
 * un promedio de calificación (averageRating/ratingsCount) actualizado por el
 * servicio de reseñas.
 */
const eventSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'El nombre del evento es obligatorio'],
      trim: true,
      minlength: 3,
      maxlength: 140,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    description: {
      type: String,
      required: [true, 'La descripción es obligatoria'],
      trim: true,
      minlength: 10,
      maxlength: 5000,
    },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: [true, 'La categoría es obligatoria'],
      index: true,
    },
    imageUrl: {
      type: String,
      trim: true,
      default: '',
    },
    imageKey: {
      type: String,
      trim: true,
      default: '',
    },
    location: {
      type: String,
      required: [true, 'La ubicación es obligatoria'],
      trim: true,
      minlength: 3,
      maxlength: 200,
    },
    modality: {
      type: String,
      enum: EVENT_MODALITY_VALUES,
      default: EVENT_MODALITY.IN_PERSON,
    },
    date: {
      type: Date,
      required: [true, 'La fecha y hora del evento son obligatorias'],
      index: true,
    },
    endDate: {
      type: Date,
      default: null,
    },
    capacity: {
      type: Number,
      required: [true, 'La capacidad máxima es obligatoria'],
      min: [1, 'La capacidad mínima es 1'],
      max: [100000, 'La capacidad excede el límite permitido'],
    },
    availableSpots: {
      type: Number,
      required: true,
      min: [0, 'Los espacios disponibles no pueden ser negativos'],
    },
    price: {
      type: Number,
      min: [0, 'El precio no puede ser negativo'],
      default: 0,
    },
    currency: {
      type: String,
      trim: true,
      uppercase: true,
      default: 'CRC',
    },
    status: {
      type: String,
      enum: EVENT_STATUS_VALUES,
      default: EVENT_STATUS.DRAFT,
      index: true,
    },
    cancelReason: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    cancelledAt: {
      type: Date,
      default: null,
    },
    organizer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'El organizador responsable es obligatorio'],
      index: true,
    },
    averageRating: {
      type: Number,
      min: 0,
      max: 5,
      default: 0,
    },
    ratingsCount: {
      type: Number,
      min: 0,
      default: 0,
    },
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

// Índices compuestos para búsquedas, filtros y dashboards
eventSchema.index({ status: 1, date: 1 });
eventSchema.index({ category: 1, status: 1, date: 1 });
eventSchema.index({ organizer: 1, createdAt: -1 });
eventSchema.index({ location: 1 });

// true si el evento es gratuito (precio 0).
eventSchema.virtual('isFree').get(function isFree() {
  return this.price === 0;
});

// Cantidad de cupos ya reservados (capacidad total menos disponibles).
eventSchema.virtual('reservedCount').get(function reservedCount() {
  return Math.max(0, this.capacity - this.availableSpots);
});

// Porcentaje de ocupación del evento, redondeado a entero (0-100).
eventSchema.virtual('occupancyRate').get(function occupancyRate() {
  if (!this.capacity) return 0;
  return Math.round(((this.capacity - this.availableSpots) / this.capacity) * 100);
});

// Antes de validar un evento nuevo: inicializa availableSpots = capacity,
// y si no trae slug, genera uno único a partir del título + sufijo aleatorio
// (evita colisiones entre eventos con el mismo nombre).
eventSchema.pre('validate', function prepareSlugAndSpots() {
  if (this.isNew && this.availableSpots === undefined && this.capacity !== undefined) {
    this.availableSpots = this.capacity;
  }
  if (!this.slug && this.title) {
    const base = slugify(this.title) || 'evento';
    const suffix = crypto.randomBytes(3).toString('hex');
    this.slug = `${base}-${suffix}`;
  }
});

export const Event = mongoose.model('Event', eventSchema);
