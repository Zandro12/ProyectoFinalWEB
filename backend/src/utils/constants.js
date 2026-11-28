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
