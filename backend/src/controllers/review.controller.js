import { reviewService } from '../services/review.service.js';

// Controller de /api/reviews: reseñas de eventos (solo asistentes con reservación) y
// su moderación (ocultar/mostrar) por parte de un admin.
export const reviewController = {
  // Publica una reseña (el service exige que el usuario tenga una reservación en el evento).
  async create(req, res) {
    const review = await reviewService.create(req.body, req.user);
    res.status(201).json({ success: true, message: 'Reseña publicada', data: { review } });
  },

  // Edita una reseña propia.
  async update(req, res) {
    const review = await reviewService.update(req.params.id, req.body, req.user);
    res.json({ success: true, message: 'Reseña actualizada', data: { review } });
  },

  // Elimina una reseña (dueño o admin).
  async remove(req, res) {
    await reviewService.remove(req.params.id, req.user);
    res.json({ success: true, message: 'Reseña eliminada' });
  },

  // Reseñas visibles de un evento (incluye si el usuario ya reseñó / puede reseñar).
  async listByEvent(req, res) {
    const data = await reviewService.listByEvent(req.params.eventId, req.validatedQuery || req.query, req.user);
    res.json({ success: true, data });
  },

  // Reseñas escritas por el usuario autenticado.
  async listMine(req, res) {
    const data = await reviewService.listMine(req.validatedQuery || req.query, req.user);
    res.json({ success: true, data });
  },

  // Cola de moderación con todas las reseñas (visibles y ocultas) [admin].
  async listForModeration(req, res) {
    const data = await reviewService.listForModeration(req.validatedQuery || req.query);
    res.json({ success: true, data });
  },

  // Alterna el estado oculto/visible de una reseña [admin].
  async moderate(req, res) {
    const review = await reviewService.moderate(req.params.id, req.body, req.user);
    res.json({
      success: true,
      message: review.isHidden ? 'Reseña ocultada' : 'Reseña visible nuevamente',
      data: { review },
    });
  },
};
