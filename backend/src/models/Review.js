import mongoose from 'mongoose';
import { REVIEW_COMMENT_MAX_LENGTH } from '../utils/constants.js';

/**
 * Reseña (calificación + comentario opcional) que un asistente deja sobre un
 * evento. Puede ser ocultada por un admin (moderación) sin eliminarla, lo que
 * la excluye del promedio público y de los listados visibles.
 */
const reviewSchema = new mongoose.Schema(
  {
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
    rating: {
      type: Number,
      required: [true, 'La calificación es obligatoria'],
      min: [1, 'La calificación mínima es 1'],
      max: [5, 'La calificación máxima es 5'],
      validate: { validator: Number.isInteger, message: 'La calificación debe ser un número entero' },
    },
    comment: {
      type: String,
      trim: true,
      maxlength: [REVIEW_COMMENT_MAX_LENGTH, `El comentario no puede superar ${REVIEW_COMMENT_MAX_LENGTH} caracteres`],
      default: '',
    },
    // Moderación: una reseña oculta deja de ser pública y no cuenta para el promedio del evento.
    isHidden: { type: Boolean, default: false },
    hiddenAt: { type: Date, default: null },
    hiddenBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    moderationReason: { type: String, trim: true, maxlength: 300, default: '' },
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

// Una sola reseña por usuario y evento.
reviewSchema.index({ event: 1, user: 1 }, { unique: true });
// Listado público de un evento (solo visibles, más recientes primero) y recálculo del promedio.
reviewSchema.index({ event: 1, isHidden: 1, createdAt: -1 });
// Cola de moderación y "mis reseñas".
reviewSchema.index({ isHidden: 1, createdAt: -1 });
reviewSchema.index({ user: 1, createdAt: -1 });

export const Review = mongoose.model('Review', reviewSchema);
