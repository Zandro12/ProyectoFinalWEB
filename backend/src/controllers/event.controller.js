import { eventService } from '../services/event.service.js';

// Controller de /api/events: delega toda la lógica de negocio a eventService y solo
// traduce el resultado a la respuesta HTTP.
export const eventController = {
  // Listado público de eventos (filtros/paginación ya validados en req.validatedQuery).
  async list(req, res) {
    const data = await eventService.list(req.validatedQuery || req.query, req.user);
    res.json({ success: true, data });
  },

  // Eventos del organizador autenticado (incluye borradores/cancelados).
  async listMine(req, res) {
    const data = await eventService.list(req.validatedQuery || req.query, req.user, {
      forceOrganizerId: req.user._id,
    });
    res.json({ success: true, data });
  },

  // Detalle por ID o slug.
  async getOne(req, res) {
    const event = await eventService.getOne(req.params.idOrSlug, req.user);
    res.json({ success: true, data: { event } });
  },

  // Crea un evento nuevo (queda en borrador hasta publicarlo).
  async create(req, res) {
    const event = await eventService.create(req.body, req.user);
    res.status(201).json({ success: true, message: 'Evento creado correctamente', data: { event } });
  },

  // Actualiza campos del evento (el service valida que el organizer sea el dueño).
  async update(req, res) {
    const event = await eventService.update(req.params.id, req.body, req.user);
    res.json({ success: true, message: 'Evento actualizado', data: { event } });
  },

  // Publica el evento (pasa de borrador a visible en el listado público).
  async publish(req, res) {
    const event = await eventService.publish(req.params.id, req.user);
    res.json({ success: true, message: 'Evento publicado', data: { event } });
  },

  // Cancela el evento; el service se encarga de notificar por correo a los asistentes.
  async cancel(req, res) {
    const event = await eventService.cancel(req.params.id, req.body?.reason, req.user);
    res.json({ success: true, message: 'Evento cancelado', data: { event } });
  },

  // Elimina el evento de forma definitiva.
  async remove(req, res) {
    await eventService.remove(req.params.id, req.user);
    res.json({ success: true, message: 'Evento eliminado' });
  },
};
