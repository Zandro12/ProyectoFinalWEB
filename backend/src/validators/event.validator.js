// Esquemas Zod para /api/events: listado con filtros públicos y CRUD del
// organizador (crear, actualizar, publicar/cancelar, eliminar).
import { z } from 'zod';
import { EVENT_MODALITY_VALUES, EVENT_STATUS_VALUES } from '../utils/constants.js';

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Identificador inválido');
const boolFromQuery = z.enum(['true', 'false']).transform((v) => v === 'true');
const isoDate = z
  .string()
  .refine((v) => !Number.isNaN(Date.parse(v)), 'Fecha inválida (usa formato ISO 8601)');

export const listEventsSchema = z.object({
  query: z.object({
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(60).optional(),
    search: z.string().trim().max(120).optional(),
    category: z.string().trim().max(80).optional(),
    location: z.string().trim().max(120).optional(),
    dateFrom: isoDate.optional(),
    dateTo: isoDate.optional(),
    upcoming: boolFromQuery.optional(),
    minPrice: z.coerce.number().min(0).optional(),
    maxPrice: z.coerce.number().min(0).optional(),
    isFree: boolFromQuery.optional(),
    onlyAvailable: boolFromQuery.optional(),
    status: z.enum(EVENT_STATUS_VALUES).optional(),
    organizer: objectId.optional(),
    sortBy: z.enum(['date', 'createdAt', 'price', 'availableSpots', 'averageRating']).optional(),
    sortOrder: z.enum(['asc', 'desc']).optional(),
  }),
});

export const createEventSchema = z.object({
  body: z.object({
    title: z.string().trim().min(3, 'El título es muy corto').max(140),
    description: z.string().trim().min(10, 'La descripción debe tener al menos 10 caracteres').max(5000),
    category: z.string().trim().min(1, 'La categoría es obligatoria'),
    imageUrl: z.union([z.url('URL de imagen inválida'), z.literal('')]).optional(),
    imageKey: z.string().trim().max(250).optional(),
    location: z.string().trim().min(3, 'La ubicación es muy corta').max(200),
    modality: z.enum(EVENT_MODALITY_VALUES).optional(),
    date: isoDate,
    endDate: isoDate.nullable().optional(),
    capacity: z.coerce.number().int().min(1, 'La capacidad mínima es 1').max(100000),
    price: z.coerce.number().min(0, 'El precio no puede ser negativo').default(0),
    currency: z.string().trim().min(3).max(4).optional(),
    status: z.enum(['draft', 'published']).optional(),
  }),
});

export const updateEventSchema = z.object({
  params: z.object({ id: objectId }),
  body: z
    .object({
      title: z.string().trim().min(3, 'El título es muy corto').max(140).optional(),
      description: z.string().trim().min(10).max(5000).optional(),
      category: z.string().trim().min(1).optional(),
      imageUrl: z.union([z.url('URL de imagen inválida'), z.literal('')]).optional(),
      imageKey: z.string().trim().max(250).optional(),
      location: z.string().trim().min(3).max(200).optional(),
      modality: z.enum(EVENT_MODALITY_VALUES).optional(),
      date: isoDate.optional(),
      endDate: isoDate.nullable().optional(),
      capacity: z.coerce.number().int().min(1).max(100000).optional(),
      price: z.coerce.number().min(0).optional(),
      currency: z.string().trim().min(3).max(4).optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'Debes enviar al menos un campo para actualizar',
    }),
});

export const eventIdParamSchema = z.object({
  params: z.object({ id: objectId }),
});

// El body es opcional: se puede cancelar un evento sin dar motivo.
export const cancelEventSchema = z.object({
  params: z.object({ id: objectId }),
  body: z
    .object({
      reason: z.string().trim().max(500).optional(),
    })
    .optional()
    .default({}),
});
