// Esquemas Zod para /api/reports: generación (PDF/CSV vía Cloudflare Worker + R2)
// y consulta del historial de reportes de un organizador.
import { z } from 'zod';
import { REPORT_FORMAT_VALUES } from '../models/Report.js';

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Identificador inválido');

export const generateReportSchema = z.object({
  params: z.object({ eventId: objectId }),
  body: z
    .object({ format: z.enum(REPORT_FORMAT_VALUES, { error: 'El formato debe ser pdf o csv' }).default('pdf') })
    .default({ format: 'pdf' }),
});

export const listReportsSchema = z.object({
  query: z.object({
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(50).optional(),
    event: objectId.optional(),
    format: z.enum(REPORT_FORMAT_VALUES).optional(),
  }),
});

export const reportIdParamSchema = z.object({
  params: z.object({ id: objectId }),
});
