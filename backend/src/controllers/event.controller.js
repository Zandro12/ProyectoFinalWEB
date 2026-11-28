import { eventService } from '../services/event.service.js';

export const eventController = {
  async list(req, res) {
    const data = await eventService.list(req.validatedQuery || req.query, req.user);
    res.json({ success: true, data });
  },

  async listMine(req, res) {
    const data = await eventService.list(req.validatedQuery || req.query, req.user, {
      forceOrganizerId: req.user._id,
    });
    res.json({ success: true, data });
  },

  async getOne(req, res) {
    const event = await eventService.getOne(req.params.idOrSlug, req.user);
    res.json({ success: true, data: { event } });
  },

  async create(req, res) {
    const event = await eventService.create(req.body, req.user);
    res.status(201).json({ success: true, message: 'Evento creado correctamente', data: { event } });
  },

  async update(req, res) {
    const event = await eventService.update(req.params.id, req.body, req.user);
    res.json({ success: true, message: 'Evento actualizado', data: { event } });
  },

  async publish(req, res) {
    const event = await eventService.publish(req.params.id, req.user);
    res.json({ success: true, message: 'Evento publicado', data: { event } });
  },

  async cancel(req, res) {
    const event = await eventService.cancel(req.params.id, req.body?.reason, req.user);
    res.json({ success: true, message: 'Evento cancelado', data: { event } });
  },

  async remove(req, res) {
    await eventService.remove(req.params.id, req.user);
    res.json({ success: true, message: 'Evento eliminado' });
  },
};
