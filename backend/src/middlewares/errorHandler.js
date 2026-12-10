/**
 * Manejo centralizado de errores de Express: convierte errores de distintas
 * fuentes (Mongoose, JWT, Multer, JSON malformado) a un formato de respuesta
 * uniforme { success, message, errors? }, sin filtrar detalles internos en producción.
 */
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

/** Middleware final de rutas: si ninguna ruta coincidió, genera un error 404 con la URL solicitada. */
export function notFound(req, res, next) {
  next(AppError.notFound(`Ruta no encontrada: ${req.method} ${req.originalUrl}`));
}

// Normaliza errores conocidos de Mongoose/JWT a AppError.
function normalize(err) {
  if (err instanceof AppError) return err;

  if (err.name === 'ValidationError' && err.errors) {
    const details = Object.values(err.errors).map((e) => ({
      field: e.path,
      message: e.message,
    }));
    return new AppError('Error de validación', 400, details);
  }
  if (err.name === 'CastError') {
    return new AppError(`Valor inválido para "${err.path}"`, 400);
  }
  if (err.code === 11000) {
    const field = Object.keys(err.keyValue || {})[0] || 'campo';
    return new AppError(`Ya existe un registro con ese ${field}`, 409);
  }
  if (err.name === 'JsonWebTokenError') return new AppError('Token inválido', 401);
  if (err.name === 'TokenExpiredError') return new AppError('Token expirado', 401);
  if (err.type === 'entity.parse.failed') return new AppError('JSON malformado', 400);
  if (err.name === 'MulterError') {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return new AppError('La imagen supera el tamaño máximo permitido (5 MB)', 400);
    }
    return new AppError(`Error al procesar el archivo: ${err.message}`, 400);
  }

  return err;
}

// Middleware centralizado: respuesta consistente, sin stack ni detalles internos en producción.
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  const error = normalize(err);
  const isOperational = error instanceof AppError;
  const status = isOperational ? error.statusCode : 500;

  if (!isOperational || status >= 500) console.error('[error]', err);

  const body = {
    success: false,
    message: isOperational || !env.isProd ? error.message : 'Error interno del servidor',
  };
  if (isOperational && error.details) body.errors = error.details;
  if (!env.isProd && !isOperational) body.stack = err.stack;

  res.status(status).json(body);
}
