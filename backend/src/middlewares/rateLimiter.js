import rateLimit from 'express-rate-limit';

// En pruebas automatizadas los límites se desactivan (salvo que se pida lo contrario) para no falsear resultados.
const skip = () => process.env.NODE_ENV === 'test' && process.env.ENABLE_RATE_LIMIT_IN_TEST !== 'true';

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
