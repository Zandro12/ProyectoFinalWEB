import { reportService } from '../services/report.service.js';

// Controller de /api/reports: generación (vía Cloudflare Worker) y descarga de
// reportes PDF/CSV de un evento, disponibles para su organizador o un admin.
export const reportController = {
  // Pide al Worker generar el reporte del evento y lo deja listo en R2.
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

  // Lista los reportes generados (del organizador autenticado, o todos si es admin).
  async listMine(req, res) {
    const data = await reportService.listMine(req.validatedQuery || req.query, req.user);
    res.json({ success: true, data });
  },

  // Devuelve una URL firmada temporal para descargar el archivo desde R2.
  async download(req, res) {
    const { report, downloadUrl, expiresIn } = await reportService.getDownload(req.params.id, req.user);
    res.json({ success: true, data: { report, downloadUrl, expiresIn } });
  },
};
