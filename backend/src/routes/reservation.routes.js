import { Router } from 'express';
import { reservationController as c } from '../controllers/reservation.controller.js';
import { asyncHandler as h } from '../utils/asyncHandler.js';
import { validate } from '../middlewares/validate.js';
import { authenticate, authorize } from '../middlewares/auth.js';
import { ROLES } from '../utils/constants.js';
import {
  createReservationSchema,
  listMyReservationsSchema,
  listEventReservationsSchema,
  reservationIdParamSchema,
} from '../validators/reservation.validator.js';

// Rutas de /api/reservations: reservar cupos, consultar y cancelar reservaciones. Al crear
// una reservación el service genera también las entradas (tickets) con su QR/UUID.
const router = Router();

// Todas las rutas de reservaciones requieren sesión.
router.use(authenticate);

// Reservar espacios en un evento (solo asistentes)
router.post('/', authorize(ROLES.ATTENDEE), validate(createReservationSchema), h(c.create));

// Historial de reservaciones del usuario autenticado
router.get('/mine', validate(listMyReservationsSchema), h(c.listMine));

// Reservaciones de un evento (organizador dueño o admin)
router.get(
  '/event/:eventId',
  authorize(ROLES.ORGANIZER, ROLES.ADMIN),
  validate(listEventReservationsSchema),
  h(c.listByEvent)
);

// Detalle (dueño, organizador del evento o admin; se valida en el servicio)
router.get('/:id', validate(reservationIdParamSchema), h(c.getOne));

// Cancelación (dueño o admin; solo antes de que inicie el evento)
router.patch('/:id/cancel', validate(reservationIdParamSchema), h(c.cancel));

export default router;
