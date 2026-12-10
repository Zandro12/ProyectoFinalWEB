import { reservationService } from '../services/reservation.service.js';

// Controller de /api/reservations: reservar cupos en un evento y administrar esas
// reservaciones (consulta, listado, cancelación).
export const reservationController = {
  // Crea la reservación y, junto con ella, las entradas (tickets) con su QR/UUID.
  async create(req, res) {
    const { reservation, tickets } = await reservationService.create(req.body, req.user);
    res.status(201).json({
      success: true,
      message: 'Reservación creada correctamente',
      data: { reservation, tickets },
    });
  },

  // Historial de reservaciones del usuario autenticado.
  async listMine(req, res) {
    const data = await reservationService.listMine(req.validatedQuery || req.query, req.user);
    res.json({ success: true, data });
  },

  // Reservaciones de un evento específico (organizador dueño del evento o admin).
  async listByEvent(req, res) {
    const data = await reservationService.listByEvent(
      req.params.eventId,
      req.validatedQuery || req.query,
      req.user
    );
    res.json({ success: true, data });
  },

  // Detalle de una reservación (dueño, organizador del evento o admin; se valida en el service).
  async getOne(req, res) {
    const reservation = await reservationService.getOne(req.params.id, req.user);
    res.json({ success: true, data: { reservation } });
  },

  // Cancela la reservación (solo antes de que inicie el evento).
  async cancel(req, res) {
    const reservation = await reservationService.cancel(req.params.id, req.user);
    res.json({ success: true, message: 'Reservación cancelada', data: { reservation } });
  },
};
