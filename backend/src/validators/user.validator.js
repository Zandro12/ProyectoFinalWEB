// Esquemas Zod para /api/users: listado administrativo y cambio de rol/estado
// (activar/desactivar cuentas) — uso exclusivo del admin.
import { z } from 'zod';
import { ROLE_VALUES } from '../utils/constants.js';

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Identificador de usuario inválido');
const boolFromQuery = z.enum(['true', 'false']).transform((v) => v === 'true');

export const listUsersSchema = z.object({
  query: z.object({
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
    role: z.enum(ROLE_VALUES, { error: 'Rol inválido' }).optional(),
    isActive: boolFromQuery.optional(),
    isEmailVerified: boolFromQuery.optional(),
    search: z.string().trim().max(100).optional(),
    sortBy: z.enum(['createdAt', 'name', 'email', 'lastLoginAt']).optional(),
    sortOrder: z.enum(['asc', 'desc']).optional(),
  }),
});

export const userIdParamSchema = z.object({
  params: z.object({ id: objectId }),
});

export const updateUserRoleSchema = z.object({
  params: z.object({ id: objectId }),
  body: z.object({
    role: z.enum(ROLE_VALUES, { error: 'Rol inválido: debe ser admin, organizer o attendee' }),
  }),
});

export const updateUserStatusSchema = z.object({
  params: z.object({ id: objectId }),
  body: z.object({
    isActive: z.boolean({ error: 'isActive debe ser booleano' }),
  }),
});
