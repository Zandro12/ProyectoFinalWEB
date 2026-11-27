import { AppError } from '../utils/AppError.js';
import { verifyAccessToken } from '../utils/tokens.js';
import { userRepository } from '../repositories/user.repository.js';

/**
 * Autenticación: exige un access token válido en "Authorization: Bearer <token>".
 * Deja el usuario en req.user.
 */
export async function authenticate(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const [scheme, token] = header.split(' ');
    if (scheme !== 'Bearer' || !token) throw AppError.unauthorized('Token de acceso requerido');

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

    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}
