/**
 * Middleware genérico de validación de requests usando esquemas de Zod
 * (uno por recurso, definidos en validators/). Se usa en casi todas las rutas.
 */
import { AppError } from '../utils/AppError.js';

/**
 * Valida body, params y query con un schema de Zod.
 * Si es válido, reemplaza los datos por los ya parseados (limpios y tipados).
 */
export const validate = (schema) => (req, res, next) => {
  const result = schema.safeParse({ body: req.body, params: req.params, query: req.query });

  if (!result.success) {
    const details = result.error.issues.map((issue) => ({
      field: issue.path.slice(1).join('.') || issue.path.join('.'),
      message: issue.message,
    }));
    return next(AppError.badRequest('Datos inválidos', details));
  }

  const { body, params, query } = result.data;
  if (body) req.body = body;
  if (params) req.params = params;
  // En Express 5 req.query es solo lectura: se expone el resultado en req.validatedQuery.
  if (query) req.validatedQuery = query;
  next();
};
