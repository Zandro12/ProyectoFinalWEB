import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

export function signAccessToken(user) {
  return jwt.sign({ sub: user._id.toString(), role: user.role }, env.jwt.accessSecret, {
    expiresIn: env.jwt.accessExpires,
  });
}

export function signRefreshToken(user, sessionId) {
  return jwt.sign({ sub: user._id.toString(), sid: sessionId.toString() }, env.jwt.refreshSecret, {
    expiresIn: env.jwt.refreshExpires,
  });
}

export const verifyAccessToken = (token) => jwt.verify(token, env.jwt.accessSecret);
export const verifyRefreshToken = (token) => jwt.verify(token, env.jwt.refreshSecret);

// Hash SHA-256 para guardar tokens en BD sin exponerlos.
export const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

// Token aleatorio criptográficamente seguro (verificación de email, reset, etc.).
export const randomToken = (bytes = 32) => crypto.randomBytes(bytes).toString('hex');

// Fecha de expiración a partir del exp del JWT.
export const expiryFromJwt = (token) => new Date(jwt.decode(token).exp * 1000);
