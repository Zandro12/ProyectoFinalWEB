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
} from '../validators/auth.validator.js';

const router = Router();

// Registro y sesión
router.post('/register', authLimiter, validate(registerSchema), h(c.register));
router.post('/login', authLimiter, validate(loginSchema), h(c.login));
router.post('/refresh', h(c.refresh));
router.post('/logout', h(c.logout));
router.post('/logout-all', authenticate, h(c.logoutAll));
router.get('/me', authenticate, h(c.me));

// Verificación de correo
router.post('/verify-email', validate(verifyEmailSchema), h(c.verifyEmail));
router.post('/resend-verification', authLimiter, authenticate, h(c.resendVerification));

// Recuperación de contraseña
router.post('/forgot-password', authLimiter, validate(forgotPasswordSchema), h(c.forgotPassword));
router.post('/reset-password', authLimiter, validate(resetPasswordSchema), h(c.resetPassword));

export default router;
