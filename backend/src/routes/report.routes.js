import { Router } from 'express';
import { reportController as c } from '../controllers/report.controller.js';
import { asyncHandler as h } from '../utils/asyncHandler.js';
import { validate } from '../middlewares/validate.js';
import { authenticate, authorize } from '../middlewares/auth.js';
import { ROLES } from '../utils/constants.js';
import { generateReportSchema, listReportsSchema, reportIdParamSchema } from '../validators/report.validator.js';

// Rutas de /api/reports: generación y descarga de reportes (PDF/CSV) que se procesan
// de forma serverless en un Cloudflare Worker y se almacenan en R2. Solo organizer/admin.
const router = Router();

router.use(authenticate, authorize(ROLES.ORGANIZER, ROLES.ADMIN));

// Genera un reporte PDF/CSV de un evento invocando al Cloudflare Worker
router.post('/events/:eventId', validate(generateReportSchema), h(c.generate));

// Reportes del organizador (o de todos si es admin)
router.get('/mine', validate(listReportsSchema), h(c.listMine));

// URL firmada temporal para descargar un reporte
router.get('/:id/download', validate(reportIdParamSchema), h(c.download));

export default router;
