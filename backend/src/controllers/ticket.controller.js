import { ticketService } from '../services/ticket.service.js';

// Controller de /api/tickets: entradas digitales generadas al reservar y su
// validación/check-in (escaneo de QR o pegado del código) en la puerta del evento.
export const ticketController = {
  // Entradas del usuario autenticado.
  async listMine(req, res) {
    const data = await ticketService.listMine(req.validatedQuery || req.query, req.user);
    res.json({ success: true, data });
  },

  // Detalle de una entrada por ID o por código.
  async getOne(req, res) {
    const ticket = await ticketService.getOne(req.params.idOrCode, req.user);
    res.json({ success: true, data: { ticket } });
  },

  // Valida y consume la entrada en el check-in (el service rechaza una entrada ya usada
  // devolviendo un 409, evitando el doble ingreso con el mismo QR).
  async validate(req, res) {
    const ticket = await ticketService.validate(req.body, req.user);
    res.json({
      success: true,
      message: 'Entrada válida, ingreso registrado',
      data: { ticket },
    });
  },
};
