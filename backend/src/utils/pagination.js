/**
 * Utilidades compartidas por los repositorios/servicios: búsquedas seguras
 * con regex, generación de slugs y paginación consistente en toda la API.
 */

/**
 * Escapa caracteres especiales de expresiones regulares para búsquedas seguras (evita ReDoS).
 */
export function escapeRegex(value = '') {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Convierte un texto en slug URL-safe sin tildes ni símbolos especiales.
 */
export function slugify(text = '') {
  return String(text)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Normaliza parámetros de paginación con límites seguros.
 */
export function parsePagination(query = {}, { defaultLimit = 12, maxLimit = 100 } = {}) {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(maxLimit, Math.max(1, Number(query.limit) || defaultLimit));
  const skip = (page - 1) * limit;
  return { page, limit, skip };
}

/**
 * Construye una respuesta paginada consistente en toda la API.
 */
export function buildPaginatedResponse({ items, total, page, limit }) {
  const totalPages = Math.max(1, Math.ceil(total / limit));
  return {
    items,
    pagination: {
      total,
      page,
      limit,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1,
    },
  };
}
