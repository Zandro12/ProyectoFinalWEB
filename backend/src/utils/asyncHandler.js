/**
 * Envuelve controladores async para delegar los errores al middleware de errores.
 * Evita tener que escribir try/catch en cada controlador: si la promesa de "fn"
 * rechaza, el error se pasa automáticamente a next(err).
 */
export const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);
