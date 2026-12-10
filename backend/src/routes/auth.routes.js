import { Router } from 'express';
import { authController as c } from '../controllers/auth.controller.js';
import { asyncHandler as h } from '../utils/asyncHandler.js';
import { validate } from '../middlewares/validate.js';
import { authenticate } from '../middlewares/auth.js';
import { authLimiter } from '../middlewares/rateLimiter.js';
import {
  registerSchema,
  loginSchema,
  verifyEmailSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  googleTokenSchema,
  updateProfileSchema,
  changePasswordSchema,
} from '../validators/auth.validator.js';

// Rutas públicas/privadas bajo /api/auth: registro, login, sesión (JWT access + refresh
// cookie httpOnly), perfil propio, OAuth con Google, verificación de correo y recuperación
// de contraseña. `authLimiter` aplica rate limiting a los endpoints sensibles a fuerza bruta.
const router = Router();

// Registro y sesión
router.post('/register', authLimiter, validate(registerSchema), h(c.register)); // Crea cuenta (rol attendee por defecto) y envía correo de verificación
router.post('/login', authLimiter, validate(loginSchema), h(c.login)); // Valida credenciales y devuelve accessToken + cookie de refreshToken
router.post('/refresh', h(c.refresh)); // Emite un nuevo accessToken a partir de la cookie refreshToken
router.post('/logout', h(c.logout)); // Invalida el refreshToken actual (cierra la sesión actual)
router.post('/logout-all', authenticate, h(c.logoutAll)); // Invalida todos los refreshTokens del usuario autenticado

// Perfil y seguridad de cuenta
router.get('/me', authenticate, h(c.me)); // Devuelve el perfil del usuario autenticado
router.patch('/me', authenticate, validate(updateProfileSchema), h(c.updateMe)); // Actualiza datos del perfil propio
router.post('/change-password', authLimiter, authenticate, validate(changePasswordSchema), h(c.changePassword)); // Cambia la contraseña verificando la actual

// Google OAuth 2.0 (redirección + ID Token)
router.get('/google', authLimiter, h(c.googleRedirect)); // Redirige al consentimiento de Google (flujo web)
router.get('/google/callback', h(c.googleCallback)); // Callback de Google: crea/vincula usuario y redirige al frontend con sesión iniciada
router.post('/google', authLimiter, validate(googleTokenSchema), h(c.googleTokenLogin)); // Login alterno enviando el ID Token de Google directamente (SPA)

// Verificación de correo
router.post('/verify-email', validate(verifyEmailSchema), h(c.verifyEmail)); // Marca el correo como verificado usando el token recibido por email
router.post('/resend-verification', authLimiter, authenticate, h(c.resendVerification)); // Reenvía el correo de verificación al usuario autenticado

// Recuperación de contraseña
router.post('/forgot-password', authLimiter, validate(forgotPasswordSchema), h(c.forgotPassword)); // Genera token de reseteo y envía correo (no revela si el email existe)
router.post('/reset-password', authLimiter, validate(resetPasswordSchema), h(c.resetPassword)); // Establece una nueva contraseña usando el token de reseteo

export default router;
