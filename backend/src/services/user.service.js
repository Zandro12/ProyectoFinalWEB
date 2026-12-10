// Service de administración de usuarios (uso exclusivo del panel admin):
// listado/búsqueda, cambio de rol y activar/desactivar cuentas, con
// protecciones para que un admin no se quite permisos ni se desactive a sí mismo.
import { userRepository } from '../repositories/user.repository.js';
import { sessionRepository } from '../repositories/session.repository.js';
import { AppError } from '../utils/AppError.js';
import { ROLES } from '../utils/constants.js';
import { escapeRegex, parsePagination, buildPaginatedResponse } from '../utils/pagination.js';

const SORT_FIELDS = ['createdAt', 'name', 'email', 'lastLoginAt'];

export const userService = {
  /** Lista usuarios con filtros (rol, activo, verificado, búsqueda por nombre/email) y orden/paginación. */
  async list(query = {}) {
    const { page, limit, skip } = parsePagination(query, { defaultLimit: 15, maxLimit: 100 });
    const filter = {};

    if (query.role) filter.role = query.role;
    if (query.isActive !== undefined) filter.isActive = query.isActive;
    if (query.isEmailVerified !== undefined) filter.isEmailVerified = query.isEmailVerified;

    if (query.search) {
      const regex = new RegExp(escapeRegex(query.search), 'i');
      filter.$or = [{ name: regex }, { email: regex }];
    }

    const sortField = SORT_FIELDS.includes(query.sortBy) ? query.sortBy : 'createdAt';
    const sortDir = query.sortOrder === 'asc' ? 1 : -1;

    const { items, total } = await userRepository.findPaginated({
      filter,
      sort: { [sortField]: sortDir },
      skip,
      limit,
    });

    return buildPaginatedResponse({ items, total, page, limit });
  },

  /** Obtiene un usuario por id (uso administrativo). */
  async getById(id) {
    const user = await userRepository.findById(id);
    if (!user) throw AppError.notFound('Usuario no encontrado');
    return user;
  },

  /**
   * Cambia el rol de un usuario. Un admin no puede autodegradarse (quitarse
   * el rol de admin a sí mismo), para evitar quedar sin administradores.
   */
  async updateRole(targetUserId, newRole, actorUser) {
    if (String(targetUserId) === String(actorUser._id) && newRole !== ROLES.ADMIN) {
      throw AppError.badRequest('No puedes quitarte a ti mismo el rol de administrador');
    }

    const user = await userRepository.updateById(targetUserId, { role: newRole });
    if (!user) throw AppError.notFound('Usuario no encontrado');
    return user;
  },

  /**
   * Activa o desactiva una cuenta. Un admin no puede desactivarse a sí
   * mismo; al desactivar a alguien más, se revocan todas sus sesiones.
   */
  async updateStatus(targetUserId, isActive, actorUser) {
    if (String(targetUserId) === String(actorUser._id) && !isActive) {
      throw AppError.badRequest('No puedes desactivar tu propia cuenta');
    }

    const user = await userRepository.updateById(targetUserId, { isActive });
    if (!user) throw AppError.notFound('Usuario no encontrado');

    // Si se desactiva la cuenta, se cierran de inmediato todas sus sesiones activas.
    if (!isActive) {
      await sessionRepository.revokeAllForUser(user._id);
    }
    return user;
  },
};
