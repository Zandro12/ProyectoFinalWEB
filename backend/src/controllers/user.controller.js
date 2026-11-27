import { userService } from '../services/user.service.js';

export const userController = {
  async list(req, res) {
    const data = await userService.list(req.validatedQuery || req.query);
    res.json({ success: true, data });
  },

  async getById(req, res) {
    const user = await userService.getById(req.params.id);
    res.json({ success: true, data: { user } });
  },

  async updateRole(req, res) {
    const user = await userService.updateRole(req.params.id, req.body.role, req.user);
    res.json({ success: true, message: 'Rol de usuario actualizado', data: { user } });
  },

  async updateStatus(req, res) {
    const user = await userService.updateStatus(req.params.id, req.body.isActive, req.user);
    const msg = user.isActive ? 'Usuario reactivado' : 'Usuario desactivado';
    res.json({ success: true, message: msg, data: { user } });
  },
};
