// Service de "cuenta de usuario": maneja los flujos de verificación de correo
// y de recuperación de contraseña (olvidé mi contraseña / reset). No gestiona
// login/registro directo, eso vive en auth.service.js.
import { authTokenRepository } from '../repositories/authToken.repository.js';
import { userRepository } from '../repositories/user.repository.js';
import { sessionRepository } from '../repositories/session.repository.js';
import { TOKEN_TYPES } from '../models/AuthToken.js';
import { mailService } from './mail.service.js';
import { AppError } from '../utils/AppError.js';
import { hashToken, randomToken } from '../utils/tokens.js';

const HOUR = 60 * 60 * 1000;
// Tiempo de vida de cada tipo de token de un solo uso antes de expirar.
const TTL = {
  [TOKEN_TYPES.EMAIL_VERIFICATION]: 24 * HOUR,
  [TOKEN_TYPES.PASSWORD_RESET]: 1 * HOUR,
};

/**
 * Invalida cualquier token pendiente previo del mismo tipo para el usuario
 * (evita que queden varios enlaces válidos a la vez), genera uno nuevo
 * aleatorio, guarda solo su hash en la base de datos (nunca el valor en
 * claro) y devuelve el token en claro para incluirlo en el enlace del correo.
 */
async function createToken(userId, type) {
  await authTokenRepository.invalidatePending(userId, type);
  const token = randomToken(32);
  await authTokenRepository.create({
    user: userId,
    type,
    tokenHash: hashToken(token),
    expiresAt: new Date(Date.now() + TTL[type]),
  });
  return token;
}

/**
 * Busca el token por su hash y lo marca como usado (operación atómica a
 * nivel de repositorio) para que no pueda reutilizarse; lanza error si no
 * existe, ya fue consumido o expiró.
 */
async function consumeToken(token, type) {
  const record = await authTokenRepository.consume(hashToken(token), type);
  if (!record) throw AppError.badRequest('El enlace es inválido, ya fue usado o expiró');
  return record;
}

export const accountService = {
  /** Crea y envía el correo de verificación de email para un usuario recién registrado. */
  async sendVerification(user) {
    if (user.isEmailVerified) return;
    const token = await createToken(user._id, TOKEN_TYPES.EMAIL_VERIFICATION);
    await mailService.sendVerificationEmail(user, token);
  },

  /** Reenvía el correo de verificación cuando el usuario lo solicita manualmente. */
  async resendVerification(userId) {
    const user = await userRepository.findById(userId);
    if (!user) throw AppError.notFound('Usuario no encontrado');
    if (user.isEmailVerified) throw AppError.badRequest('Tu correo ya está verificado');
    await this.sendVerification(user);
  },

  /** Confirma el email del usuario a partir del token recibido por correo. */
  async verifyEmail(token) {
    const record = await consumeToken(token, TOKEN_TYPES.EMAIL_VERIFICATION);
    const user = await userRepository.updateById(record.user, { isEmailVerified: true });
    if (!user) throw AppError.notFound('Usuario no encontrado');
    return user;
  },

  /**
   * Inicia el flujo de "olvidé mi contraseña".
   * Siempre responde igual exista o no el email, para no revelar qué cuentas están registradas.
   */
  async forgotPassword(email) {
    const user = await userRepository.findByEmail(email);
    if (!user || !user.isActive) return;
    const token = await createToken(user._id, TOKEN_TYPES.PASSWORD_RESET);
    await mailService.sendPasswordResetEmail(user, token);
  },

  /**
   * Aplica la nueva contraseña usando el token de reset, marca el correo como
   * verificado (ya que el usuario demostró tener acceso a él) y revoca todas
   * las sesiones activas por seguridad, obligando a iniciar sesión de nuevo.
   */
  async resetPassword(token, newPassword) {
    const record = await consumeToken(token, TOKEN_TYPES.PASSWORD_RESET);
    const user = await userRepository.findById(record.user);
    if (!user) throw AppError.notFound('Usuario no encontrado');

    user.password = newPassword; // el hook pre('save') aplica el hash
    user.isEmailVerified = true; // demostró control del correo
    if (user.authProvider !== 'local') user.authProvider = 'local';
    await user.save();

    // Por seguridad se cierran todas las sesiones abiertas.
    await sessionRepository.revokeAllForUser(user._id);
    await mailService.sendPasswordChangedEmail(user);
  },
};
