import { Router } from 'express';
import { ticketController as c } from '../controllers/ticket.controller.js';
import { asyncHandler as h } from '../utils/asyncHandler.js';
import { validate } from '../middlewares/validate.js';
import { authenticate, authorize } from '../middlewares/auth.js';
import { ROLES } from '../utils/constants.js';
import {
  listMyTicketsSchema,
  validateTicketSchema,
  ticketIdOrCodeParamSchema,
} from '../validators/ticket.validator.js';

// Rutas de /api/tickets: entradas digitales (QR/UUID) generadas al reservar, y su
// validación/check-in en la puerta del evento.
const router = Router();

router.use(authenticate);

// Entradas digitales del usuario autenticado
router.get('/mine', validate(listMyTicketsSchema), h(c.listMine));

// Check-in en puerta: valida y consume una entrada (organizador dueño del evento o admin)
router.post(
  '/validate',
  authorize(ROLES.ORGANIZER, ROLES.ADMIN),
  validate(validateTicketSchema),
  h(c.validate)
);

// Detalle por ID o por código (dueño, organizador del evento o admin; se valida en el servicio)
router.get('/:idOrCode', validate(ticketIdOrCodeParamSchema), h(c.getOne));

export default router;
