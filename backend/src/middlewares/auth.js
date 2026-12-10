/**
 * Middlewares de autenticación (JWT) y autorización por rol (RBAC).
 * El access token NO se guarda en cookie: el frontend lo manda en el header
 * "Authorization: Bearer <token>" en cada petición.
 */
import { AppError } from '../utils/AppError.js';
import { verifyAccessToken } from '../utils/tokens.js';
import { userRepository } from '../repositories/user.repository.js';

/** Verifica la firma/expiración del access token y busca el usuario activo correspondiente en la BD. */
async function resolveUserFromToken(token) {
  let payload;
  try {
    payload = verifyAccessToken(token);
  } catch (err) {
    throw AppError.unauthorized(
      err.name === 'TokenExpiredError' ? 'Token expirado' : 'Token inválido'
    );
  }

  const user = await userRepository.findById(payload.sub);
  if (!user || !user.isActive) throw AppError.unauthorized('Usuario no disponible');
  return user;
}

/**
 * Autenticación obligatoria: exige "Authorization: Bearer <token>" válido y deja el usuario en req.user.
 */
export async function authenticate(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const [scheme, token] = header.split(' ');
    if (scheme !== 'Bearer' || !token) throw AppError.unauthorized('Token de acceso requerido');

    req.user = await resolveUserFromToken(token);
    next();
  } catch (err) {
    next(err);
  }
}

/**
 * Autenticación opcional: si no viene cabecera Bearer continúa como visitante (req.user = null);
 * si viene un token, lo valida igual que authenticate.
 */
export async function optionalAuthenticate(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    if (!header) {
      req.user = null;
      return next();
    }
    const [scheme, token] = header.split(' ');
    if (scheme !== 'Bearer' || !token) throw AppError.unauthorized('Formato de autorización inválido');

    req.user = await resolveUserFromToken(token);
    next();
  } catch (err) {
    next(err);
  }
}

/**
 * Autorización por roles (RBAC): valida que el usuario autenticado posea uno de los roles permitidos.
 */
export function authorize(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) return next(AppError.unauthorized('No autenticado'));
    if (!allowedRoles.includes(req.user.role)) {
      return next(AppError.forbidden('No tienes permisos para realizar esta acción'));
    }
    next();
  };
}
