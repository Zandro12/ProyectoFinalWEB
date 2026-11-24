import rateLimit from 'express-rate-limit';

const handler = (message) => (req, res) =>
  res.status(429).json({ success: false, message });

// Límite general para toda la API.
export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: true,
  legacyHeaders: false,
  handler: handler('Demasiadas solicitudes, intenta más tarde'),
});

// Límite estricto contra fuerza bruta (login, registro, reset de contraseña).
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  handler: handler('Demasiados intentos, espera 15 minutos'),
});
