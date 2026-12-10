// Service de login con Google (OAuth2): soporta tanto el flujo de
// redirección con "code" como el de "ID token" directo desde el frontend,
// verifica el token con Google y crea/vincula el usuario local correspondiente.
import { OAuth2Client } from 'google-auth-library';
import { env } from '../config/env.js';
import { userRepository } from '../repositories/user.repository.js';
import { authService } from './auth.service.js';
import { AppError } from '../utils/AppError.js';
import { ROLES } from '../utils/constants.js';

// Crea el cliente OAuth2 de Google; falla rápido si no hay credenciales configuradas en el servidor.
function getGoogleClient() {
  if (!env.google.clientId || !env.google.clientSecret) {
    throw new AppError('Google OAuth no está configurado en el servidor', 503);
  }
  return new OAuth2Client(
    env.google.clientId,
    env.google.clientSecret,
    env.google.callbackUrl
  );
}

// Valida la firma/expiración del ID token con la librería oficial de Google
// y exige que el email venga verificado por Google antes de confiar en él.
async function verifyGoogleIdToken(client, idToken) {
  let ticket;
  try {
    ticket = await client.verifyIdToken({
      idToken,
      audience: env.google.clientId,
    });
  } catch {
    throw AppError.unauthorized('Token de Google inválido o expirado');
  }

  const payload = ticket.getPayload();
  if (!payload?.sub || !payload?.email) {
    throw AppError.badRequest('Google no proporcionó la información mínima de perfil');
  }
  if (!payload.email_verified) {
    throw AppError.forbidden('Tu cuenta de Google debe tener el correo verificado');
  }
  return payload;
}

/**
 * Busca el usuario por googleId o vincula una cuenta local existente con el mismo email verificado,
 * o crea una cuenta nueva con rol attendee.
 */
async function upsertGoogleUser(payload, meta) {
  let user = await userRepository.findByGoogleId(payload.sub);

  if (!user) {
    user = await userRepository.findByEmail(payload.email);
    if (user) {
      if (!user.isActive) throw AppError.forbidden('Tu cuenta está desactivada');
      user.googleId = payload.sub;
      user.isEmailVerified = true;
      if (!user.avatar && payload.picture) user.avatar = payload.picture;
      user.lastLoginAt = new Date();
      await user.save();
    } else {
      user = await userRepository.create({
        name: payload.name || payload.email.split('@')[0],
        email: payload.email,
        googleId: payload.sub,
        avatar: payload.picture,
        role: ROLES.ATTENDEE,
        authProvider: 'google',
        isEmailVerified: true,
        lastLoginAt: new Date(),
      });
    }
  } else {
    if (!user.isActive) throw AppError.forbidden('Tu cuenta está desactivada');
    user.lastLoginAt = new Date();
    if (!user.avatar && payload.picture) user.avatar = payload.picture;
    await user.save();
  }

  const tokens = await authService.issueTokens(user, meta);
  return { user, ...tokens };
}

export const oauthService = {
  upsertGoogleUser,

  /** Construye la URL a la que se redirige al usuario para iniciar el consentimiento de Google. */
  getAuthorizationUrl(state) {
    const client = getGoogleClient();
    return client.generateAuthUrl({
      access_type: 'online',
      scope: ['openid', 'email', 'profile'],
      prompt: 'select_account',
      state,
    });
  },

  /** Flujo "code": canjea el código de autorización por tokens de Google y luego valida el ID token. */
  async authenticateWithCode(code, meta) {
    if (!code) throw AppError.badRequest('Código de autorización requerido');
    const client = getGoogleClient();

    let tokens;
    try {
      const response = await client.getToken(code);
      tokens = response.tokens;
    } catch {
      throw AppError.unauthorized('No se pudo canjear el código de autorización de Google');
    }

    if (!tokens?.id_token) {
      throw AppError.unauthorized('Google no devolvió un ID token válido');
    }

    const payload = await verifyGoogleIdToken(client, tokens.id_token);
    return upsertGoogleUser(payload, meta);
  },

  /** Flujo "ID token": el frontend (Google Identity Services) ya obtuvo el token; aquí solo se valida. */
  async authenticateWithIdToken(idToken, meta) {
    if (!env.google.clientId) {
      throw new AppError('Google OAuth no está configurado en el servidor', 503);
    }
    const client = new OAuth2Client(env.google.clientId);
    const payload = await verifyGoogleIdToken(client, idToken);
    return upsertGoogleUser(payload, meta);
  },
};
