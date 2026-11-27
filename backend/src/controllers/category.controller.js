import { categoryService } from '../services/category.service.js';

export const categoryController = {
  async list(req, res) {
    const data = await categoryService.list(req.validatedQuery || req.query, req.user);
    res.json({ success: true, data });
  },

  async getOne(req, res) {
    const category = await categoryService.getOne(req.params.idOrSlug, req.user);
    res.json({ success: true, data: { category } });
  },

  async create(req, res) {
    const category = await categoryService.create(req.body);
    res.status(201).json({ success: true, message: 'Categoría creada', data: { category } });
  },

  async update(req, res) {
    const category = await categoryService.update(req.params.id, req.body);
    res.json({ success: true, message: 'Categoría actualizada', data: { category } });
  },

  async remove(req, res) {
    await categoryService.remove(req.params.id);
    res.json({ success: true, message: 'Categoría eliminada' });
  },
};
