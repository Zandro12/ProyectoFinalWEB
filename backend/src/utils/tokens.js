/**
 * Emisión y verificación de JWT de acceso/refresh, y utilidades de hashing
 * para tokens de un solo uso (verificación de email, reset de contraseña).
 * El access token es de corta duración y vive en memoria en el frontend;
 * el refresh token es de larga duración y viaja en una cookie httpOnly,
 * ligado a una sesión concreta (sid) para poder revocarlo individualmente.
 */
import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

/** Firma un access token de corta duración con el id y rol del usuario. */
export function signAccessToken(user) {
  return jwt.sign({ sub: user._id.toString(), role: user.role }, env.jwt.accessSecret, {
    expiresIn: env.jwt.accessExpires,
  });
}

/** Firma un refresh token de larga duración, ligado a una sesión (sid) para poder revocarla individualmente. */
export function signRefreshToken(user, sessionId) {
  return jwt.sign({ sub: user._id.toString(), sid: sessionId.toString() }, env.jwt.refreshSecret, {
    expiresIn: env.jwt.refreshExpires,
  });
}

// Lanzan si el token es inválido o expiró (el middleware/servicio que las llama captura el error).
export const verifyAccessToken = (token) => jwt.verify(token, env.jwt.accessSecret);
export const verifyRefreshToken = (token) => jwt.verify(token, env.jwt.refreshSecret);

// Hash SHA-256 para guardar tokens en BD sin exponerlos.
export const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

// Token aleatorio criptográficamente seguro (verificación de email, reset, etc.).
export const randomToken = (bytes = 32) => crypto.randomBytes(bytes).toString('hex');

// Fecha de expiración a partir del exp del JWT.
export const expiryFromJwt = (token) => new Date(jwt.decode(token).exp * 1000);
