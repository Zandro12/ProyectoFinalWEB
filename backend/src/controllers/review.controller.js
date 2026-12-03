import { reviewService } from '../services/review.service.js';

export const reviewController = {
  async create(req, res) {
    const review = await reviewService.create(req.body, req.user);
    res.status(201).json({ success: true, message: 'Reseña publicada', data: { review } });
  },

  async update(req, res) {
    const review = await reviewService.update(req.params.id, req.body, req.user);
    res.json({ success: true, message: 'Reseña actualizada', data: { review } });
  },

  async remove(req, res) {
    await reviewService.remove(req.params.id, req.user);
    res.json({ success: true, message: 'Reseña eliminada' });
  },

  async listByEvent(req, res) {
    const data = await reviewService.listByEvent(req.params.eventId, req.validatedQuery || req.query, req.user);
    res.json({ success: true, data });
  },

  async listMine(req, res) {
    const data = await reviewService.listMine(req.validatedQuery || req.query, req.user);
    res.json({ success: true, data });
  },

  async listForModeration(req, res) {
    const data = await reviewService.listForModeration(req.validatedQuery || req.query);
    res.json({ success: true, data });
  },

  async moderate(req, res) {
    const review = await reviewService.moderate(req.params.id, req.body, req.user);
    res.json({
      success: true,
      message: review.isHidden ? 'Reseña ocultada' : 'Reseña visible nuevamente',
      data: { review },
    });
  },
};
