import { reportService } from '../services/report.service.js';

export const reportController = {
  async generate(req, res) {
    const { report, downloadUrl, expiresIn } = await reportService.generateForEvent({
      eventId: req.params.eventId,
      format: req.body.format,
      user: req.user,
    });
    res.status(201).json({
      success: true,
      message: 'Reporte generado correctamente',
      data: { report, downloadUrl, expiresIn },
    });
  },

  async listMine(req, res) {
    const data = await reportService.listMine(req.validatedQuery || req.query, req.user);
    res.json({ success: true, data });
  },

  async download(req, res) {
    const { report, downloadUrl, expiresIn } = await reportService.getDownload(req.params.id, req.user);
    res.json({ success: true, data: { report, downloadUrl, expiresIn } });
  },
};
