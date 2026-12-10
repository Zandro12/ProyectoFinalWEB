import { categoryService } from '../services/category.service.js';

// Controller de /api/categories: CRUD del catálogo de categorías de eventos.
export const categoryController = {
  // Lista categorías (incluye inactivas solo si el usuario es admin).
  async list(req, res) {
    const data = await categoryService.list(req.validatedQuery || req.query, req.user);
    res.json({ success: true, data });
  },

  // Detalle por ID o slug.
  async getOne(req, res) {
    const category = await categoryService.getOne(req.params.idOrSlug, req.user);
    res.json({ success: true, data: { category } });
  },

  // Crea una categoría nueva [admin].
  async create(req, res) {
    const category = await categoryService.create(req.body);
    res.status(201).json({ success: true, message: 'Categoría creada', data: { category } });
  },

  // Actualiza una categoría existente [admin].
  async update(req, res) {
    const category = await categoryService.update(req.params.id, req.body);
    res.json({ success: true, message: 'Categoría actualizada', data: { category } });
  },

  // Elimina una categoría [admin].
  async remove(req, res) {
    await categoryService.remove(req.params.id);
    res.json({ success: true, message: 'Categoría eliminada' });
  },
};
