// Esquemas Zod para /api/dashboard: métricas de organizador/admin, listados
// administrativos de eventos/reservaciones y consultas/ejecución de cron jobs.
import { z } from 'zod';
import { EVENT_STATUS_VALUES, RESERVATION_STATUS_VALUES } from '../utils/constants.js';
import { CRON_JOB_VALUES, CRON_STATUS_VALUES, CRON_TRIGGER_VALUES } from '../models/CronLog.js';

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Identificador inválido');
const dateText = z
  .string()
  .trim()
  .refine((v) => !Number.isNaN(Date.parse(v)), 'Fecha inválida (usa AAAA-MM-DD o formato ISO)');

const days = z.coerce.number().int().min(7, 'Mínimo 7 días').max(90, 'Máximo 90 días').optional();
const paging = {
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(50).optional(),
};

export const organizerDashboardSchema = z.object({
  query: z.object({
    days,
    eventsLimit: z.coerce.number().int().min(1).max(50).optional(),
    organizerId: objectId.optional(),
  }),
});

export const adminDashboardSchema = z.object({
  query: z.object({ days }),
});

export const adminEventsSchema = z.object({
  query: z.object({
    ...paging,
    status: z.enum(EVENT_STATUS_VALUES).optional(),
    category: objectId.optional(),
    organizer: objectId.optional(),
    search: z.string().trim().max(120).optional(),
    from: dateText.optional(),
    to: dateText.optional(),
  }),
});

export const adminReservationsSchema = z.object({
  query: z.object({
    ...paging,
    status: z.enum(RESERVATION_STATUS_VALUES).optional(),
    event: objectId.optional(),
    user: objectId.optional(),
    search: z.string().trim().max(40).optional(),
    from: dateText.optional(),
    to: dateText.optional(),
  }),
});

export const cronLogsSchema = z.object({
  query: z.object({
    ...paging,
    job: z.enum(CRON_JOB_VALUES).optional(),
    status: z.enum(CRON_STATUS_VALUES).optional(),
    trigger: z.enum(CRON_TRIGGER_VALUES).optional(),
  }),
});

// Valida que el nombre de job en la URL (/dashboard/cron/:job/run) sea uno conocido.
export const runCronJobSchema = z.object({
  params: z.object({ job: z.enum(CRON_JOB_VALUES, { error: 'Tarea desconocida' }) }),
});
