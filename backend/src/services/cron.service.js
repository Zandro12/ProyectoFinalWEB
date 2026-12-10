// Service de tareas programadas (cron): define los dos jobs del sistema
// (reportes diarios y recordatorios de evento), los ejecuta con control de
// concurrencia/solapamiento y deja un registro auditable en CronLog.
import { env } from '../config/env.js';
import { cronRepository as repo } from '../repositories/cron.repository.js';
import { reportService } from './report.service.js';
import { mailService } from './mail.service.js';
import { CRON_JOBS, CRON_JOB_VALUES } from '../models/CronLog.js';
import { AppError } from '../utils/AppError.js';
import { parsePagination, buildPaginatedResponse } from '../utils/pagination.js';

const MAX_LOGGED_ERRORS = 20;
// Una ejecución "running" más antigua que esto se considera interrumpida.
const STALE_AFTER_MS = 30 * 60 * 1000;

// Convierte cualquier error a un mensaje corto y seguro de guardar en el log.
const errorText = (err) => (err?.message || String(err)).slice(0, 300);

/**
 * Proceso diario de reportes: por cada evento activo consulta sus reservaciones, calcula estadísticas,
 * invoca al Worker para generar el reporte (guardado en R2) y notifica al organizador por correo.
 */
export async function processDailyReports(now = new Date()) {
  const events = await repo.findActiveEvents(now);
  const summary = { eventsFound: events.length, reportsGenerated: 0, reportsFailed: 0, emailsSent: 0, emailsFailed: 0 };
  const errors = [];

  // Secuencial a propósito: evita saturar al Worker y al proveedor de correo.
  for (const item of events) {
    try {
      const { report, event, metrics } = await reportService.generateForEvent({
        eventId: item._id,
        format: env.cron.reportFormat,
        user: null,
        source: 'cron',
      });
      summary.reportsGenerated += 1;

      const organizer = event.organizer;
      if (organizer?.email) {
        const sent = await mailService.sendReportGenerated(organizer, event, report, metrics);
        if (sent) summary.emailsSent += 1;
        else summary.emailsFailed += 1;
      }
    } catch (err) {
      summary.reportsFailed += 1;
      errors.push(`Evento "${item.title}" (${item._id}): ${errorText(err)}`);
    }
  }
  return { summary, errors };
}

/**
 * Proceso de recordatorios: detecta eventos que inician en las próximas horas y envía un correo a cada
 * asistente con reservación confirmada que todavía no lo recibió.
 */
export async function processEventReminders(now = new Date()) {
  const until = new Date(now.getTime() + env.cron.reminderWindowHours * 3600 * 1000);
  const events = await repo.findEventsStartingBefore(now, until);
  const summary = { eventsFound: events.length, remindersSent: 0, remindersFailed: 0, alreadyClaimed: 0 };
  const errors = [];

  for (const event of events) {
    const reservations = await repo.findPendingReminders(event._id);
    for (const reservation of reservations) {
      const user = reservation.user;
      if (!user?.email) continue;

      // Reclamo atómico: si otra ejecución ya tomó este recordatorio, se omite.
      const claimed = await repo.claimReminder(reservation._id);
      if (!claimed) {
        summary.alreadyClaimed += 1;
        continue;
      }

      const result = await mailService.sendEventReminder(user, event, reservation);
      if (result === null) {
        // El envío falló: se libera la marca para reintentar en la próxima ejecución.
        await repo.releaseReminder(reservation._id);
        summary.remindersFailed += 1;
        errors.push(`Reservación ${reservation.code} (${user.email}): no se pudo enviar el recordatorio`);
      } else {
        summary.remindersSent += 1;
      }
    }
  }
  return { summary, errors };
}

const PROCESSORS = {
  [CRON_JOBS.DAILY_REPORTS]: processDailyReports,
  [CRON_JOBS.EVENT_REMINDERS]: processEventReminders,
};

const FAILURE_KEYS = ['reportsFailed', 'emailsFailed', 'remindersFailed'];
const SUCCESS_KEYS = ['reportsGenerated', 'emailsSent', 'remindersSent'];

// Decide el estado final de una ejecución comparando cuántas operaciones
// fallaron contra cuántas tuvieron éxito: success (sin fallos), partial
// (hubo fallos pero también éxitos) o failed (todo falló).
function resolveStatus(summary) {
  const failed = FAILURE_KEYS.reduce((acc, k) => acc + (summary[k] || 0), 0);
  const ok = SUCCESS_KEYS.reduce((acc, k) => acc + (summary[k] || 0), 0);
  if (failed === 0) return 'success';
  return ok > 0 ? 'partial' : 'failed';
}

/**
 * Ejecuta una tarea dejando evidencia en la colección CronLog (inicio, fin, duración, resultado y errores).
 * Nunca lanza excepciones: una tarea programada que falla no debe tumbar el servidor.
 */
export async function runCronJob(job, { trigger = 'schedule', now = new Date() } = {}) {
  const processor = PROCESSORS[job];
  if (!processor) throw AppError.badRequest('Tarea desconocida');

  const startedAtMs = Date.now();
  await repo.closeStale(job, new Date(startedAtMs - STALE_AFTER_MS));

  // Evita ejecuciones simultáneas de la misma tarea (por ejemplo, una ejecución lenta que se solapa con la siguiente).
  const running = await repo.findRunning(job, new Date(startedAtMs - STALE_AFTER_MS));
  if (running) {
    console.warn(`[cron] ${job}: se omite porque ya hay una ejecución en curso`);
    return { skipped: true, log: running };
  }

  const log = await repo.createLog({ job, trigger, status: 'running', startedAt: new Date(startedAtMs) });
  console.log(`[cron] ${job}: inicio (${trigger})`);

  let result;
  try {
    const { summary, errors } = await processor(now);
    result = {
      status: resolveStatus(summary),
      summary,
      errors: errors.slice(0, MAX_LOGGED_ERRORS),
      message: errors.length > MAX_LOGGED_ERRORS ? `Se muestran ${MAX_LOGGED_ERRORS} de ${errors.length} errores` : '',
    };
  } catch (err) {
    console.error(`[cron] ${job}: error inesperado:`, err.message);
    result = { status: 'failed', summary: {}, errors: [errorText(err)], message: 'La tarea terminó con un error inesperado' };
  }

  const finishedAt = new Date();
  const saved = await repo.finishLog(log._id, {
    ...result,
    finishedAt,
    durationMs: finishedAt.getTime() - startedAtMs,
  });
  console.log(`[cron] ${job}: fin (${result.status}) ${JSON.stringify(result.summary)}`);
  return { skipped: false, log: saved };
}

export const cronService = {
  jobs: CRON_JOB_VALUES,

  // Historial de ejecuciones y configuración vigente (para el panel de administración y la defensa).
  async listLogs(query = {}) {
    const { page, limit, skip } = parsePagination(query, { defaultLimit: 10, maxLimit: 50 });
    const filter = {};
    if (query.job) filter.job = query.job;
    if (query.status) filter.status = query.status;
    if (query.trigger) filter.trigger = query.trigger;

    const { items, total } = await repo.findPaginated({ filter, skip, limit });
    return {
      ...buildPaginatedResponse({ items, total, page, limit }),
      schedules: {
        enabled: env.cron.enabled,
        timezone: env.cron.timezone,
        jobs: [
          { job: CRON_JOBS.DAILY_REPORTS, schedule: env.cron.reportsSchedule, format: env.cron.reportFormat },
          {
            job: CRON_JOBS.EVENT_REMINDERS,
            schedule: env.cron.remindersSchedule,
            windowHours: env.cron.reminderWindowHours,
          },
        ],
      },
    };
  },

  // Ejecución manual (solo administradores) pensada para demostraciones; queda registrada con trigger "manual".
  async runManually(job) {
    if (!PROCESSORS[job]) throw AppError.badRequest('Tarea desconocida');
    return runCronJob(job, { trigger: 'manual' });
  },
};
