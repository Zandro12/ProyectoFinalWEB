import { reservationService } from '../services/reservation.service.js';

export const reservationController = {
  async create(req, res) {
    const { reservation, tickets } = await reservationService.create(req.body, req.user);
    res.status(201).json({
      success: true,
      message: 'Reservación creada correctamente',
      data: { reservation, tickets },
    });
  },

  async listMine(req, res) {
    const data = await reservationService.listMine(req.validatedQuery || req.query, req.user);
    res.json({ success: true, data });
  },

  async listByEvent(req, res) {
    const data = await reservationService.listByEvent(
      req.params.eventId,
      req.validatedQuery || req.query,
      req.user
    );
    res.json({ success: true, data });
  },

  async getOne(req, res) {
    const reservation = await reservationService.getOne(req.params.id, req.user);
    res.json({ success: true, data: { reservation } });
  },

  async cancel(req, res) {
    const reservation = await reservationService.cancel(req.params.id, req.user);
    res.json({ success: true, message: 'Reservación cancelada', data: { reservation } });
  },
};
