import { Router } from 'express';
import { dashboardController as c } from '../controllers/dashboard.controller.js';
import { asyncHandler as h } from '../utils/asyncHandler.js';
import { validate } from '../middlewares/validate.js';
import { authenticate, authorize } from '../middlewares/auth.js';
import { ROLES } from '../utils/constants.js';
import {
  organizerDashboardSchema,
  adminDashboardSchema,
  adminEventsSchema,
  adminReservationsSchema,
  cronLogsSchema,
  runCronJobSchema,
} from '../validators/dashboard.validator.js';

// Rutas de /api/dashboard: analíticas para organizador y administrador, además de
// consulta y disparo manual de los cron jobs (ver backend/src/jobs/scheduler.js).
const router = Router();

router.use(authenticate); // Todas las rutas de este router requieren sesión iniciada

// Estadísticas del organizador (sus eventos) o de la plataforma si lo consulta un administrador
router.get(
  '/organizer',
  authorize(ROLES.ORGANIZER, ROLES.ADMIN),
  validate(organizerDashboardSchema),
  h(c.organizer)
);

// Estadísticas generales de la plataforma y listados administrativos
router.get('/admin', authorize(ROLES.ADMIN), validate(adminDashboardSchema), h(c.admin));
router.get('/admin/events', authorize(ROLES.ADMIN), validate(adminEventsSchema), h(c.listEvents));
router.get(
  '/admin/reservations',
  authorize(ROLES.ADMIN),
  validate(adminReservationsSchema),
  h(c.listReservations)
);

// Historial de ejecuciones de las tareas programadas (evidencia para la defensa)
router.get('/cron-logs', authorize(ROLES.ADMIN), validate(cronLogsSchema), h(c.cronLogs));
// Ejecución manual de una tarea para demostraciones (queda registrada con trigger "manual")
router.post('/cron-jobs/:job/run', authorize(ROLES.ADMIN), validate(runCronJobSchema), h(c.runCronJob));

export default router;
