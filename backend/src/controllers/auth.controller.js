import { env } from '../config/env.js';
import { authService } from '../services/auth.service.js';
import { accountService } from '../services/account.service.js';

const REFRESH_COOKIE = 'refreshToken';

// El refresh token viaja en cookie httpOnly (inaccesible desde JS -> protege contra XSS).
const cookieOptions = {
  httpOnly: true,
  secure: env.isProd,
  sameSite: env.isProd ? 'none' : 'lax',
  path: '/api/auth',
  maxAge: 7 * 24 * 60 * 60 * 1000,
};

const meta = (req) => ({ userAgent: req.get('user-agent'), ip: req.ip });

function sendAuth(res, status, { user, accessToken, refreshToken }) {
  res.cookie(REFRESH_COOKIE, refreshToken, cookieOptions);
  res.status(status).json({ success: true, data: { user, accessToken } });
}

export const authController = {
  async register(req, res) {
    const result = await authService.register(req.body, meta(req));
    sendAuth(res, 201, result);
  },

  async login(req, res) {
    const result = await authService.login(req.body, meta(req));
    sendAuth(res, 200, result);
  },

  async refresh(req, res) {
    const result = await authService.refresh(req.cookies?.[REFRESH_COOKIE], meta(req));
    sendAuth(res, 200, result);
  },

  async logout(req, res) {
    await authService.logout(req.cookies?.[REFRESH_COOKIE]);
    res.clearCookie(REFRESH_COOKIE, { ...cookieOptions, maxAge: undefined });
    res.json({ success: true, message: 'Sesión cerrada' });
  },

  async logoutAll(req, res) {
    await authService.logoutAll(req.user._id);
    res.clearCookie(REFRESH_COOKIE, { ...cookieOptions, maxAge: undefined });
    res.json({ success: true, message: 'Se cerraron todas las sesiones' });
  },

  async me(req, res) {
    res.json({ success: true, data: { user: req.user } });
  },

  async verifyEmail(req, res) {
    const user = await accountService.verifyEmail(req.body.token);
    res.json({ success: true, message: 'Correo verificado correctamente', data: { user } });
  },

  async resendVerification(req, res) {
    await accountService.resendVerification(req.user._id);
    res.json({ success: true, message: 'Te enviamos un nuevo correo de verificación' });
  },

  async forgotPassword(req, res) {
    await accountService.forgotPassword(req.body.email);
    res.json({
      success: true,
      message: 'Si el correo está registrado, recibirás un enlace para restablecer tu contraseña',
    });
  },

  async resetPassword(req, res) {
    await accountService.resetPassword(req.body.token, req.body.password);
    res.clearCookie(REFRESH_COOKIE, { ...cookieOptions, maxAge: undefined });
    res.json({ success: true, message: 'Contraseña actualizada. Inicia sesión de nuevo' });
  },
};
