// Service de categorías de eventos: CRUD con slug único generado a partir
// del nombre y reglas de visibilidad (solo admin ve/gestiona inactivas).
import mongoose from 'mongoose';
import { categoryRepository } from '../repositories/category.repository.js';
import { AppError } from '../utils/AppError.js';
import { ROLES } from '../utils/constants.js';
import {
  escapeRegex,
  slugify,
  parsePagination,
  buildPaginatedResponse,
} from '../utils/pagination.js';

export const categoryService = {
  /** Lista categorías paginadas, con búsqueda por texto y filtro de inactivas (solo admin). */
  async list(query = {}, currentUser = null) {
    const { page, limit, skip } = parsePagination(query, { defaultLimit: 50, maxLimit: 100 });
    const filter = {};

    // Solo el administrador puede pedir categorías inactivas.
    const canSeeInactive = currentUser?.role === ROLES.ADMIN && query.includeInactive === true;
    if (!canSeeInactive) filter.isActive = true;

    if (query.search) {
      const regex = new RegExp(escapeRegex(query.search), 'i');
      filter.$or = [{ name: regex }, { description: regex }];
    }

    const { items, total } = await categoryRepository.findPaginated({
      filter,
      sort: { name: 1 },
      skip,
      limit,
    });
    return buildPaginatedResponse({ items, total, page, limit });
  },

  /** Busca una categoría por id o slug; oculta las inactivas a quien no es admin. */
  async getOne(idOrSlug, currentUser = null) {
    const category = await categoryRepository.findByIdOrSlug(idOrSlug);
    if (!category) throw AppError.notFound('Categoría no encontrada');
    if (!category.isActive && currentUser?.role !== ROLES.ADMIN) {
      throw AppError.notFound('Categoría no encontrada');
    }
    return category;
  },

  /** Crea una categoría generando el slug a partir del nombre; rechaza nombres/slugs duplicados. */
  async create(data) {
    const slug = slugify(data.name);
    if (!slug) throw AppError.badRequest('El nombre de la categoría no es válido');

    const duplicate = await categoryRepository.exists({
      $or: [{ name: new RegExp(`^${escapeRegex(data.name.trim())}$`, 'i') }, { slug }],
    });
    if (duplicate) throw AppError.conflict('Ya existe una categoría con ese nombre');

    return categoryRepository.create({ ...data, slug });
  },

  /** Actualiza campos de una categoría; si cambia el nombre, recalcula el slug y valida duplicados. */
  async update(id, data) {
    const category = await categoryRepository.findById(id);
    if (!category) throw AppError.notFound('Categoría no encontrada');

    if (data.name !== undefined) {
      const slug = slugify(data.name);
      if (!slug) throw AppError.badRequest('El nombre de la categoría no es válido');

      const duplicate = await categoryRepository.exists({
        _id: { $ne: category._id },
        $or: [{ name: new RegExp(`^${escapeRegex(data.name.trim())}$`, 'i') }, { slug }],
      });
      if (duplicate) throw AppError.conflict('Ya existe otra categoría con ese nombre');

      category.name = data.name;
      category.slug = slug;
    }

    if (data.description !== undefined) category.description = data.description;
    if (data.icon !== undefined) category.icon = data.icon;
    if (data.color !== undefined) category.color = data.color;
    if (data.isActive !== undefined) category.isActive = data.isActive;

    await category.save();
    return category;
  },

  /** Elimina una categoría solo si no tiene eventos asociados (si tiene, sugiere desactivarla). */
  async remove(id) {
    const category = await categoryRepository.findById(id);
    if (!category) throw AppError.notFound('Categoría no encontrada');

    // Evita huérfanos si ya existen eventos asociados a esta categoría.
    const EventModel = mongoose.models.Event;
    if (EventModel && (await EventModel.exists({ category: category._id }))) {
      throw AppError.conflict(
        'No se puede eliminar porque tiene eventos asociados; desactívala en su lugar'
      );
    }

    await categoryRepository.deleteById(category._id);
  },
};
