// Esquemas Zod para /api/reviews: crear/editar reseñas propias, listarlas por
// evento o por usuario, y moderarlas (ocultar/mostrar) desde el panel admin.
import { z } from 'zod';
import { REVIEW_COMMENT_MAX_LENGTH } from '../utils/constants.js';

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Identificador inválido');
const boolFromQuery = z.enum(['true', 'false']).transform((v) => v === 'true');

const rating = z.coerce
  .number({ error: 'La calificación debe ser un número' })
  .int('La calificación debe ser un número entero')
  .min(1, 'La calificación mínima es 1')
  .max(5, 'La calificación máxima es 5');

const comment = z
  .string()
  .trim()
  .max(REVIEW_COMMENT_MAX_LENGTH, `El comentario no puede superar ${REVIEW_COMMENT_MAX_LENGTH} caracteres`);

const paging = {
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(50).optional(),
};

export const createReviewSchema = z.object({
  body: z.object({
    eventId: objectId,
    rating,
    comment: comment.optional(),
  }),
});

export const updateReviewSchema = z.object({
  params: z.object({ id: objectId }),
  body: z
    .object({ rating: rating.optional(), comment: comment.optional() })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'Debes enviar la calificación o el comentario para actualizar',
    }),
});

export const reviewIdParamSchema = z.object({
  params: z.object({ id: objectId }),
});

export const listEventReviewsSchema = z.object({
  params: z.object({ eventId: objectId }),
  query: z.object({
    ...paging,
    rating: z.coerce.number().int().min(1).max(5).optional(),
    sort: z.enum(['recent', 'highest', 'lowest']).optional(),
  }),
});

export const listMyReviewsSchema = z.object({
  query: z.object(paging),
});

export const listModerationSchema = z.object({
  query: z.object({
    ...paging,
    status: z.enum(['all', 'visible', 'hidden']).optional(),
    event: objectId.optional(),
    rating: z.coerce.number().int().min(1).max(5).optional(),
    search: z.string().trim().max(120).optional(),
    withComment: boolFromQuery.optional(),
  }),
});

// Usada por el admin para ocultar/mostrar una reseña con un motivo de moderación.
export const moderateReviewSchema = z.object({
  params: z.object({ id: objectId }),
  body: z.object({
    isHidden: z.boolean({ error: 'Indica si la reseña debe ocultarse (true) o mostrarse (false)' }),
    reason: z.string().trim().max(300).optional(),
  }),
});
