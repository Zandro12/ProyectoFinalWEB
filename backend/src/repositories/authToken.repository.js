import { AuthToken } from '../models/AuthToken.js';

// Repository: acceso a datos de la colección AuthToken (tokens de verificación de correo,
// recuperación de contraseña, etc.). Encapsula las consultas a MongoDB para esta entidad.
export const authTokenRepository = {
  // Crea un nuevo registro de token (hash, tipo, usuario dueño, fecha de expiración).
  create: (data) => AuthToken.create(data),

  // Invalida tokens pendientes del mismo tipo (solo el Ãºltimo enlace enviado es vÃ¡lido).
  invalidatePending: (userId, type) =>
    AuthToken.updateMany({ user: userId, type, usedAt: null }, { usedAt: new Date() }),

  /**
   * Consume el token de forma ATÃ“MICA: busca uno vÃ¡lido (no usado, no vencido)
   * y lo marca como usado en la misma operaciÃ³n. Dos peticiones simultÃ¡neas
   * con el mismo token no pueden consumirlo dos veces.
   */
  consume: (tokenHash, type) =>
    AuthToken.findOneAndUpdate(
      { tokenHash, type, usedAt: null, expiresAt: { $gt: new Date() } },
      { usedAt: new Date() },
      { returnDocument: 'after' }
    ),
};
