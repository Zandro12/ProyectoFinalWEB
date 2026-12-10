import { dashboardService } from '../services/dashboard.service.js';
import { cronService } from '../services/cron.service.js';

// Normaliza de dónde vienen los query params ya validados por Zod.
const queryOf = (req) => req.validatedQuery || req.query;

// Controller de /api/dashboard: analíticas agregadas para organizador/admin y el
// monitoreo/ejecución manual de los cron jobs.
export const dashboardController = {
  // Estadísticas de los eventos del organizador autenticado.
  async organizer(req, res) {
    const data = await dashboardService.organizer(queryOf(req), req.user);
    res.json({ success: true, data });
  },

  // Estadísticas globales de la plataforma [admin].
  async admin(req, res) {
    const data = await dashboardService.admin(queryOf(req));
    res.json({ success: true, data });
  },

  // Listado administrativo de todos los eventos [admin].
  async listEvents(req, res) {
    const data = await dashboardService.listEvents(queryOf(req));
    res.json({ success: true, data });
  },

  // Listado administrativo de todas las reservaciones [admin].
  async listReservations(req, res) {
    const data = await dashboardService.listReservations(queryOf(req));
    res.json({ success: true, data });
  },

  // Historial de ejecuciones de las tareas programadas (cron) [admin].
  async cronLogs(req, res) {
    const data = await cronService.listLogs(queryOf(req));
    res.json({ success: true, data });
  },

  // Dispara una tarea cron manualmente desde el panel (útil para demostraciones) [admin].
  // Si la tarea ya está corriendo, no se duplica: se informa "skipped".
  async runCronJob(req, res) {
    const { skipped, log } = await cronService.runManually(req.params.job);
    res.json({
      success: true,
      message: skipped ? 'La tarea ya se está ejecutando' : 'Tarea ejecutada manualmente',
      data: { skipped, log },
    });
  },
};
