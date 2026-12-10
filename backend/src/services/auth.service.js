// Service de autenticación: registro, login, refresh/rotación de tokens JWT,
// logout y gestión básica del perfil (los permisos por rol se validan en los
// middlewares de las rutas, aquí solo vive la lógica de negocio).
import mongoose from 'mongoose';
import { userRepository } from '../repositories/user.repository.js';
import { sessionRepository } from '../repositories/session.repository.js';
import { accountService } from './account.service.js';
import { AppError } from '../utils/AppError.js';
import { ROLES } from '../utils/constants.js';
import {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
  hashToken,
  expiryFromJwt,
} from '../utils/tokens.js';

// Roles que un usuario puede elegir al registrarse (admin nunca se autoasigna).
const SELF_ASSIGNABLE_ROLES = [ROLES.ATTENDEE, ROLES.ORGANIZER];

/**
 * Crea una sesión y emite el par de tokens.
 * El refresh token se guarda hasheado para permitir revocación y rotación.
 */
async function issueTokens(user, meta = {}) {
  // Se genera el id de la sesión antes de crearla para incluirlo en el refresh token.
  const sessionId = new mongoose.Types.ObjectId();
  const refreshToken = signRefreshToken(user, sessionId);
  await sessionRepository.create({
    _id: sessionId,
    user: user._id,
    tokenHash: hashToken(refreshToken),
    userAgent: meta.userAgent,
    ip: meta.ip,
    expiresAt: expiryFromJwt(refreshToken),
  });
  return { accessToken: signAccessToken(user), refreshToken };
}

export const authService = {
  issueTokens,

  /**
   * Registra un nuevo usuario local. El rol solo puede ser attendee u
   * organizer (SELF_ASSIGNABLE_ROLES); cualquier otro valor cae a attendee.
   * Dispara el correo de verificación y devuelve el usuario ya logueado
   * (con su access/refresh token) para no pedirle login inmediato.
   */
  async register({ name, email, password, role }, meta) {
    if (await userRepository.exists({ email: email.toLowerCase() })) {
      throw AppError.conflict('El email ya está registrado');
    }
    const user = await userRepository.create({
      name,
      email,
      password,
      role: SELF_ASSIGNABLE_ROLES.includes(role) ? role : ROLES.ATTENDEE,
      authProvider: 'local',
    });
    // Envía el correo de verificación (si el proveedor falla, el registro no se rompe).
    await accountService.sendVerification(user);
    const tokens = await issueTokens(user, meta);
    return { user, ...tokens };
  },

  /**
   * Verifica credenciales (contraseña con bcrypt vía user.comparePassword) y,
   * si son válidas, emite un nuevo par de tokens y actualiza lastLoginAt.
   */
  async login({ email, password }, meta) {
    const user = await userRepository.findByEmail(email, { withPassword: true });
    // Mismo mensaje para email o contraseña incorrectos (no revela qué cuentas existen).
    if (!user || !(await user.comparePassword(password))) {
      throw AppError.unauthorized('Credenciales inválidas');
    }
    if (!user.isActive) throw AppError.forbidden('Tu cuenta está desactivada');

    user.lastLoginAt = new Date();
    await user.save();
    const tokens = await issueTokens(user, meta);
    return { user, ...tokens };
  },

  /**
   * Rotación de refresh token: cada uso invalida el anterior.
   * Si llega un token ya revocado se asume robo y se cierran todas las sesiones del usuario.
   */
  async refresh(refreshToken, meta) {
    if (!refreshToken) throw AppError.unauthorized('Refresh token requerido');

    let payload;
    try {
      payload = verifyRefreshToken(refreshToken);
    } catch {
      throw AppError.unauthorized('Refresh token inválido o expirado');
    }

    const session = await sessionRepository.findById(payload.sid);
    if (!session || session.tokenHash !== hashToken(refreshToken)) {
      throw AppError.unauthorized('Sesión inválida');
    }
    if (session.revokedAt) {
      await sessionRepository.revokeAllForUser(session.user);
      throw AppError.unauthorized('Sesión revocada, inicia sesión de nuevo');
    }

    const user = await userRepository.findById(payload.sub);
    if (!user || !user.isActive) throw AppError.unauthorized('Usuario no disponible');

    await sessionRepository.revoke(session._id);
    const tokens = await issueTokens(user, meta);
    return { user, ...tokens };
  },

  /** Cierra la sesión actual revocando solo el refresh token recibido (vía cookie). */
  async logout(refreshToken) {
    if (!refreshToken) return;
    try {
      const { sid } = verifyRefreshToken(refreshToken);
      await sessionRepository.revoke(sid);
    } catch {
      // Token inválido: no hay sesión que cerrar.
    }
  },

  /** Cierra todas las sesiones activas del usuario en todos sus dispositivos. */
  async logoutAll(userId) {
    await sessionRepository.revokeAllForUser(userId);
  },

  /** Devuelve el perfil del usuario autenticado. */
  async getProfile(userId) {
    const user = await userRepository.findById(userId);
    if (!user) throw AppError.notFound('Usuario no encontrado');
    return user;
  },

  /** Actualiza solo los campos editables del perfil (nombre y avatar). */
  async updateProfile(userId, { name, avatar }) {
    const updates = {};
    if (name !== undefined) updates.name = name;
    if (avatar !== undefined) updates.avatar = avatar;

    const user = await userRepository.updateById(userId, updates);
    if (!user) throw AppError.notFound('Usuario no encontrado');
    return user;
  },

  /**
   * Cambia la contraseña validando primero la actual (si el usuario tiene
   * una local; las cuentas creadas por OAuth pueden no tenerla). Tras el
   * cambio revoca todas las sesiones y entrega tokens nuevos para la actual.
   */
  async changePassword(userId, { currentPassword, newPassword }, meta) {
    const user = await userRepository.findById(userId);
    if (!user) throw AppError.notFound('Usuario no encontrado');

    const withPass = await userRepository.findByEmail(user.email, { withPassword: true });
    if (withPass.password) {
      const valid = await withPass.comparePassword(currentPassword || '');
      if (!valid) throw AppError.unauthorized('La contraseña actual es incorrecta');
    }

    withPass.password = newPassword;
    withPass.authProvider = 'local';
    await withPass.save();

    await sessionRepository.revokeAllForUser(userId);
    const tokens = await issueTokens(withPass, meta);
    return { user: withPass, ...tokens };
  },
};
