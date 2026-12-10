import { env } from '../config/env.js';
import { authService } from '../services/auth.service.js';
import { accountService } from '../services/account.service.js';
import { oauthService } from '../services/oauth.service.js';
import { randomToken } from '../utils/tokens.js';

// Controller de /api/auth: orquesta request/response para registro, login, refresh,
// logout, perfil propio y OAuth con Google, delegando la lógica real a los services.
const REFRESH_COOKIE = 'refreshToken';
const OAUTH_STATE_COOKIE = 'oauth_state';

// El refresh token viaja en cookie httpOnly (inaccesible desde JS -> protege contra XSS).
const cookieOptions = {
  httpOnly: true,
  secure: env.isProd,
  sameSite: env.isProd ? 'none' : 'lax',
  path: '/api/auth',
  maxAge: 7 * 24 * 60 * 60 * 1000,
};

const oauthStateCookieOptions = {
  httpOnly: true,
  secure: env.isProd,
  sameSite: 'lax',
  path: '/api/auth/google',
  maxAge: 10 * 60 * 1000, // 10 minutos
};

// Extrae metadatos de la petición (user-agent, IP) para registrarlos junto a la sesión/token.
const meta = (req) => ({ userAgent: req.get('user-agent'), ip: req.ip });

// Respuesta estándar de autenticación: deja el refreshToken en cookie httpOnly y
// devuelve el accessToken + el usuario en el body JSON.
function sendAuth(res, status, { user, accessToken, refreshToken }) {
  res.cookie(REFRESH_COOKIE, refreshToken, cookieOptions);
  res.status(status).json({ success: true, data: { user, accessToken } });
}

export const authController = {
  // Crea una cuenta nueva (rol attendee) y deja la sesión iniciada.
  async register(req, res) {
    const result = await authService.register(req.body, meta(req));
    sendAuth(res, 201, result);
  },

  // Valida credenciales e inicia sesión.
  async login(req, res) {
    const result = await authService.login(req.body, meta(req));
    sendAuth(res, 200, result);
  },

  // Rota el refreshToken (de la cookie) por uno nuevo y emite un accessToken fresco.
  async refresh(req, res) {
    const result = await authService.refresh(req.cookies?.[REFRESH_COOKIE], meta(req));
    sendAuth(res, 200, result);
  },

  // Cierra la sesión actual invalidando el refreshToken de la cookie.
  async logout(req, res) {
    await authService.logout(req.cookies?.[REFRESH_COOKIE]);
    res.clearCookie(REFRESH_COOKIE, { ...cookieOptions, maxAge: undefined });
    res.json({ success: true, message: 'Sesión cerrada' });
  },

  // Cierra todas las sesiones activas del usuario (todos sus refreshTokens).
  async logoutAll(req, res) {
    await authService.logoutAll(req.user._id);
    res.clearCookie(REFRESH_COOKIE, { ...cookieOptions, maxAge: undefined });
    res.json({ success: true, message: 'Se cerraron todas las sesiones' });
  },

  // Devuelve el usuario ya adjuntado por el middleware authenticate.
  async me(req, res) {
    res.json({ success: true, data: { user: req.user } });
  },

  // Actualiza datos del perfil propio (nombre, etc.).
  async updateMe(req, res) {
    const user = await authService.updateProfile(req.user._id, req.body);
    res.json({ success: true, message: 'Perfil actualizado', data: { user } });
  },

  // Cambia la contraseña (requiere la actual) e invalida/renueva las sesiones.
  async changePassword(req, res) {
    const result = await authService.changePassword(req.user._id, req.body, meta(req));
    sendAuth(res, 200, result);
  },

  // Confirma el correo usando el token recibido en el email de verificación.
  async verifyEmail(req, res) {
    const user = await accountService.verifyEmail(req.body.token);
    res.json({ success: true, message: 'Correo verificado correctamente', data: { user } });
  },

  // Reenvía el correo de verificación al usuario autenticado.
  async resendVerification(req, res) {
    await accountService.resendVerification(req.user._id);
    res.json({ success: true, message: 'Te enviamos un nuevo correo de verificación' });
  },

  // Solicita el reseteo de contraseña. Responde igual exista o no el correo (evita enumeración de usuarios).
  async forgotPassword(req, res) {
    await accountService.forgotPassword(req.body.email);
    res.json({
      success: true,
      message: 'Si el correo está registrado, recibirás un enlace para restablecer tu contraseña',
    });
  },

  // Define una nueva contraseña a partir del token de reseteo y cierra la sesión anterior.
  async resetPassword(req, res) {
    await accountService.resetPassword(req.body.token, req.body.password);
    res.clearCookie(REFRESH_COOKIE, { ...cookieOptions, maxAge: undefined });
    res.json({ success: true, message: 'Contraseña actualizada. Inicia sesión de nuevo' });
  },

  // Inicia el flujo OAuth 2.0 redirigiendo a Google con parámetro anti-CSRF state.
  async googleRedirect(req, res) {
    const state = randomToken(16);
    res.cookie(OAUTH_STATE_COOKIE, state, oauthStateCookieOptions);
    const url = oauthService.getAuthorizationUrl(state);
    res.redirect(url);
  },

  // Callback de Google OAuth 2.0: valida state, canjea el code y redirige al frontend con cookie httpOnly lista.
  async googleCallback(req, res) {
    const { code, state, error } = req.query;
    const savedState = req.cookies?.[OAUTH_STATE_COOKIE];
    res.clearCookie(OAUTH_STATE_COOKIE, { ...oauthStateCookieOptions, maxAge: undefined });

    if (error || !state || !savedState || state !== savedState) {
      return res.redirect(`${env.clientUrl}/login?oauth=error`);
    }

    try {
      const { refreshToken } = await oauthService.authenticateWithCode(String(code), meta(req));
      res.cookie(REFRESH_COOKIE, refreshToken, cookieOptions);
      return res.redirect(`${env.clientUrl}/oauth/callback`);
    } catch {
      return res.redirect(`${env.clientUrl}/login?oauth=failed`);
    }
  },

  // Flujo alternativo por ID Token (botón Google Identity Services en SPA): verifica el
  // credential recibido del cliente y crea/vincula el usuario sin necesitar redirecciones.
  async googleTokenLogin(req, res) {
    const result = await oauthService.authenticateWithIdToken(req.body.credential, meta(req));
    sendAuth(res, 200, result);
  },
};
