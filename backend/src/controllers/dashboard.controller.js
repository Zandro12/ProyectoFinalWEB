import { dashboardService } from '../services/dashboard.service.js';
import { cronService } from '../services/cron.service.js';

const queryOf = (req) => req.validatedQuery || req.query;

export const dashboardController = {
  async organizer(req, res) {
    const data = await dashboardService.organizer(queryOf(req), req.user);
    res.json({ success: true, data });
  },

  async admin(req, res) {
    const data = await dashboardService.admin(queryOf(req));
    res.json({ success: true, data });
  },

  async listEvents(req, res) {
    const data = await dashboardService.listEvents(queryOf(req));
    res.json({ success: true, data });
  },

  async listReservations(req, res) {
    const data = await dashboardService.listReservations(queryOf(req));
    res.json({ success: true, data });
  },

  async cronLogs(req, res) {
    const data = await cronService.listLogs(queryOf(req));
    res.json({ success: true, data });
  },

  async runCronJob(req, res) {
    const { skipped, log } = await cronService.runManually(req.params.job);
    res.json({
      success: true,
      message: skipped ? 'La tarea ya se está ejecutando' : 'Tarea ejecutada manualmente',
      data: { skipped, log },
    });
  },
};
