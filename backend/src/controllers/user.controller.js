import { userService } from '../services/user.service.js';

// Controller de /api/users: panel administrativo de gestión de cuentas (todo exclusivo
// del rol admin, impuesto en las rutas).
export const userController = {
  // Lista usuarios (paginado/filtrable).
  async list(req, res) {
    const data = await userService.list(req.validatedQuery || req.query);
    res.json({ success: true, data });
  },

  // Detalle de un usuario por ID.
  async getById(req, res) {
    const user = await userService.getById(req.params.id);
    res.json({ success: true, data: { user } });
  },

  // Cambia el rol de un usuario (attendee/organizer/admin).
  async updateRole(req, res) {
    const user = await userService.updateRole(req.params.id, req.body.role, req.user);
    res.json({ success: true, message: 'Rol de usuario actualizado', data: { user } });
  },

  // Activa o desactiva la cuenta de un usuario.
  async updateStatus(req, res) {
    const user = await userService.updateStatus(req.params.id, req.body.isActive, req.user);
    const msg = user.isActive ? 'Usuario reactivado' : 'Usuario desactivado';
    res.json({ success: true, message: msg, data: { user } });
  },
};
