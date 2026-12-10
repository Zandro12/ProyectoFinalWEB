/**
 * Limitadores de tasa (rate limiting) para proteger la API de abuso:
 * uno general para toda la API y otro más estricto para endpoints de
 * autenticación sensibles a ataques de fuerza bruta.
 */
import rateLimit from 'express-rate-limit';

// En pruebas automatizadas los límites se desactivan (salvo que se pida lo contrario) para no falsear resultados.
const skip = () => process.env.NODE_ENV === 'test' && process.env.ENABLE_RATE_LIMIT_IN_TEST !== 'true';

/** Genera el handler de respuesta 429 (demasiadas solicitudes) con un mensaje personalizado. */
const handler = (message) => (req, res) =>
  res.status(429).json({ success: false, message });

// Límite general para toda la API.
export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  skip,
  standardHeaders: true,
  legacyHeaders: false,
  handler: handler('Demasiadas solicitudes, intenta más tarde'),
});

// Límite estricto contra fuerza bruta (login, registro, reset de contraseña).
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skip,
  standardHeaders: true,
  legacyHeaders: false,
  handler: handler('Demasiados intentos, espera 15 minutos'),
});
