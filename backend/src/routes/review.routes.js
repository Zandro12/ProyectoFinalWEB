import { Router } from 'express';
import { reviewController as c } from '../controllers/review.controller.js';
import { asyncHandler as h } from '../utils/asyncHandler.js';
import { validate } from '../middlewares/validate.js';
import { authenticate, optionalAuthenticate, authorize } from '../middlewares/auth.js';
import { ROLES } from '../utils/constants.js';
import {
  createReviewSchema,
  updateReviewSchema,
  reviewIdParamSchema,
  listEventReviewsSchema,
  listMyReviewsSchema,
  listModerationSchema,
  moderateReviewSchema,
} from '../validators/review.validator.js';

// Rutas de /api/reviews: reseñas de eventos (solo asistentes con reservación pueden crearlas)
// y moderación (ocultar/mostrar) exclusiva del rol admin.
const router = Router();

// Consulta pública de las reseñas visibles de un evento (con sesión opcional para myReview/canReview)
router.get('/event/:eventId', optionalAuthenticate, validate(listEventReviewsSchema), h(c.listByEvent));

// Reseñas del usuario autenticado
router.get('/mine', authenticate, validate(listMyReviewsSchema), h(c.listMine));

// Moderación (solo administradores)
router.get(
  '/moderation',
  authenticate,
  authorize(ROLES.ADMIN),
  validate(listModerationSchema),
  h(c.listForModeration)
);
router.patch(
  '/:id/moderation',
  authenticate,
  authorize(ROLES.ADMIN),
  validate(moderateReviewSchema),
  h(c.moderate)
);

// Crear, editar y eliminar (solo asistentes con reservación; el dueño edita, dueño o admin elimina)
router.post('/', authenticate, authorize(ROLES.ATTENDEE), validate(createReviewSchema), h(c.create));
router.patch('/:id', authenticate, authorize(ROLES.ATTENDEE), validate(updateReviewSchema), h(c.update));
router.delete('/:id', authenticate, validate(reviewIdParamSchema), h(c.remove));

export default router;
