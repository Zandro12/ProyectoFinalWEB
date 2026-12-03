export const ROLES = Object.freeze({
  ADMIN: 'admin',
  ORGANIZER: 'organizer',
  ATTENDEE: 'attendee',
});

export const ROLE_VALUES = Object.values(ROLES);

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

export const RESERVATION_STATUS = Object.freeze({
  CONFIRMED: 'confirmed',
  CANCELLED: 'cancelled',
});

export const RESERVATION_STATUS_VALUES = Object.values(RESERVATION_STATUS);

// Máximo de espacios que un usuario puede reservar en una sola reservación.
export const MAX_SPOTS_PER_RESERVATION = 10;

export const TICKET_STATUS = Object.freeze({
  VALID: 'valid',
  USED: 'used',
  CANCELLED: 'cancelled',
});

export const TICKET_STATUS_VALUES = Object.values(TICKET_STATUS);

export const REVIEW_COMMENT_MAX_LENGTH = 1000;
