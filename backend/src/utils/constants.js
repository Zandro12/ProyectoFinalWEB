/**
 * Enumeraciones y constantes compartidas por todo el backend (modelos,
 * validadores, servicios). Centralizarlas evita strings mágicos repetidos
 * y asegura que todos los módulos usen los mismos valores.
 */

// Roles del sistema (RBAC): usados por el middleware "authorize" y por el modelo User.
export const ROLES = Object.freeze({
  ADMIN: 'admin',
  ORGANIZER: 'organizer',
  ATTENDEE: 'attendee',
});

export const ROLE_VALUES = Object.values(ROLES);

// Ciclo de vida de un evento: borrador -> publicado -> (cancelado | completado).
export const EVENT_STATUS = Object.freeze({
  DRAFT: 'draft',
  PUBLISHED: 'published',
  CANCELLED: 'cancelled',
  COMPLETED: 'completed',
});

export const EVENT_STATUS_VALUES = Object.values(EVENT_STATUS);

export const EVENT_MODALITY = Object.freeze({
  IN_PERSON: 'presencial',
  ONLINE: 'virtual',
  HYBRID: 'hibrido',
});

export const EVENT_MODALITY_VALUES = Object.values(EVENT_MODALITY);

// Estado de una reservación de espacios en un evento.
export const RESERVATION_STATUS = Object.freeze({
  CONFIRMED: 'confirmed',
  CANCELLED: 'cancelled',
});

export const RESERVATION_STATUS_VALUES = Object.values(RESERVATION_STATUS);

// Máximo de espacios que un usuario puede reservar en una sola reservación.
export const MAX_SPOTS_PER_RESERVATION = 10;

// Estado de una entrada digital (ticket con QR): válida, ya usada en el check-in, o cancelada.
export const TICKET_STATUS = Object.freeze({
  VALID: 'valid',
  USED: 'used',
  CANCELLED: 'cancelled',
});

export const TICKET_STATUS_VALUES = Object.values(TICKET_STATUS);

export const REVIEW_COMMENT_MAX_LENGTH = 1000;
