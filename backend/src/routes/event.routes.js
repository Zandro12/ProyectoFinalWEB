import { Router } from 'express';
import { eventController as c } from '../controllers/event.controller.js';
import { asyncHandler as h } from '../utils/asyncHandler.js';
import { validate } from '../middlewares/validate.js';
import { authenticate, optionalAuthenticate, authorize } from '../middlewares/auth.js';
import { ROLES } from '../utils/constants.js';
import {
  listEventsSchema,
  createEventSchema,
  updateEventSchema,
  eventIdParamSchema,
  cancelEventSchema,
} from '../validators/event.validator.js';

// Rutas de /api/events: CRUD de eventos. La lectura es pública (o filtrada según el rol si hay
// sesión); la escritura requiere organizer/admin, y el service valida además que el organizer
// solo pueda modificar sus propios eventos (el admin puede sobre cualquiera).
const router = Router();

// Listado público con búsqueda, filtros y paginación
router.get('/', optionalAuthenticate, validate(listEventsSchema), h(c.list));

// Eventos propios del organizador autenticado (incluye borradores y cancelados)
router.get(
  '/mine',
  authenticate,
  authorize(ROLES.ORGANIZER, ROLES.ADMIN),
  validate(listEventsSchema),
  h(c.listMine)
);

// Detalle de evento por ID o slug
router.get('/:idOrSlug', optionalAuthenticate, h(c.getOne));

// Operaciones de organizador / administrador
router.post(
  '/',
  authenticate,
  authorize(ROLES.ORGANIZER, ROLES.ADMIN),
  validate(createEventSchema),
  h(c.create)
);

router.patch(
  '/:id',
  authenticate,
  authorize(ROLES.ORGANIZER, ROLES.ADMIN),
  validate(updateEventSchema),
  h(c.update)
);

// Publica un evento en borrador (lo hace visible en el listado público)
router.patch(
  '/:id/publish',
  authenticate,
  authorize(ROLES.ORGANIZER, ROLES.ADMIN),
  validate(eventIdParamSchema),
  h(c.publish)
);

// Cancela un evento (dispara notificaciones por correo a los asistentes con reserva)
router.patch(
  '/:id/cancel',
  authenticate,
  authorize(ROLES.ORGANIZER, ROLES.ADMIN),
  validate(cancelEventSchema),
  h(c.cancel)
);

// Elimina un evento de forma definitiva
router.delete(
  '/:id',
  authenticate,
  authorize(ROLES.ORGANIZER, ROLES.ADMIN),
  validate(eventIdParamSchema),
  h(c.remove)
);

export default router;
