// Esquemas Zod para los endpoints de /api/categories (CRUD de categorías, uso admin).
import { z } from 'zod';

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Identificador inválido');
const hexColor = z.string().regex(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, 'Color hexadecimal inválido');

export const listCategoriesSchema = z.object({
  query: z.object({
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
    search: z.string().trim().max(80).optional(),
    includeInactive: z
      .enum(['true', 'false'])
      .transform((v) => v === 'true')
      .optional(),
  }),
});

export const createCategorySchema = z.object({
  body: z.object({
    name: z.string().trim().min(2, 'El nombre es muy corto').max(60),
    description: z.string().trim().max(300).optional(),
    icon: z.string().trim().min(1).max(40).optional(),
    color: hexColor.optional(),
    isActive: z.boolean().optional(),
  }),
});

export const updateCategorySchema = z.object({
  params: z.object({ id: objectId }),
  body: z
    .object({
      name: z.string().trim().min(2, 'El nombre es muy corto').max(60).optional(),
      description: z.string().trim().max(300).optional(),
      icon: z.string().trim().min(1).max(40).optional(),
      color: hexColor.optional(),
      isActive: z.boolean().optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'Debes enviar al menos un campo para actualizar',
    }),
});

export const categoryIdParamSchema = z.object({
  params: z.object({ id: objectId }),
});
