import { Session } from '../models/Session.js';

// Repository: acceso a datos de la colección Session, que respalda los refresh tokens
// (una sesión por login/dispositivo; revocarla invalida ese refresh token).
export const sessionRepository = {
  create: (data) => Session.create(data),
  findById: (id) => Session.findById(id),
  updateById: (id, data) => Session.findByIdAndUpdate(id, data, { returnDocument: 'after' }),
  // Invalida una sesión puntual (ej: logout) marcando revokedAt.
  revoke: (id) => Session.findByIdAndUpdate(id, { revokedAt: new Date() }),
  // Invalida todas las sesiones activas de un usuario (ej: cambio de contraseña, "cerrar todas las sesiones").
  revokeAllForUser: (userId) =>
    Session.updateMany({ user: userId, revokedAt: null }, { revokedAt: new Date() }),
};
