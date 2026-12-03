import { ticketService } from '../services/ticket.service.js';

export const ticketController = {
  async listMine(req, res) {
    const data = await ticketService.listMine(req.validatedQuery || req.query, req.user);
    res.json({ success: true, data });
  },

  async getOne(req, res) {
    const ticket = await ticketService.getOne(req.params.idOrCode, req.user);
    res.json({ success: true, data: { ticket } });
  },

  async validate(req, res) {
    const ticket = await ticketService.validate(req.body, req.user);
    res.json({
      success: true,
      message: 'Entrada válida, ingreso registrado',
      data: { ticket },
    });
  },
};
