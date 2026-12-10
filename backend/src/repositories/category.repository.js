import mongoose from 'mongoose';
import { Category } from '../models/Category.js';

// Repository: acceso a datos de la colección Category (categorías de eventos).
export const categoryRepository = {
  create: (data) => Category.create(data),
  findById: (id) => Category.findById(id),
  findBySlug: (slug) => Category.findOne({ slug: slug.toLowerCase() }),
  // Acepta tanto un ObjectId de Mongo como un slug legible (usado en URLs amigables).
  findByIdOrSlug: (idOrSlug) =>
    mongoose.isValidObjectId(idOrSlug)
      ? Category.findById(idOrSlug)
      : Category.findOne({ slug: String(idOrSlug).toLowerCase() }),
  exists: (filter) => Category.exists(filter),
  updateById: (id, data) =>
    Category.findByIdAndUpdate(id, data, { returnDocument: 'after', runValidators: true }),
  deleteById: (id) => Category.findByIdAndDelete(id),

  // Lista categorías con paginación; corre el conteo total en paralelo con la consulta de items.
  async findPaginated({ filter = {}, sort = { name: 1 }, skip = 0, limit = 50 }) {
    const [items, total] = await Promise.all([
      Category.find(filter).sort(sort).skip(skip).limit(limit),
      Category.countDocuments(filter),
    ]);
    return { items, total };
  },
};
