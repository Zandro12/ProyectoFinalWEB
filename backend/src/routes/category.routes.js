import { Router } from 'express';
import { categoryController as c } from '../controllers/category.controller.js';
import { asyncHandler as h } from '../utils/asyncHandler.js';
import { validate } from '../middlewares/validate.js';
import { authenticate, optionalAuthenticate, authorize } from '../middlewares/auth.js';
import { ROLES } from '../utils/constants.js';
import {
  listCategoriesSchema,
  createCategorySchema,
  updateCategorySchema,
  categoryIdParamSchema,
} from '../validators/category.validator.js';

// Rutas de /api/categories: catálogo de categorías de eventos. Lectura pública, escritura
// restringida al rol admin.
const router = Router();

// Consultas públicas (si es admin autenticado puede incluir inactivas)
router.get('/', optionalAuthenticate, validate(listCategoriesSchema), h(c.list)); // Lista categorías (paginado/filtrable)
router.get('/:idOrSlug', optionalAuthenticate, h(c.getOne)); // Obtiene una categoría por id o slug

// Administración exclusiva para rol admin
router.post('/', authenticate, authorize(ROLES.ADMIN), validate(createCategorySchema), h(c.create)); // Crea una categoría [admin]
router.patch('/:id', authenticate, authorize(ROLES.ADMIN), validate(updateCategorySchema), h(c.update)); // Actualiza una categoría [admin]
router.delete('/:id', authenticate, authorize(ROLES.ADMIN), validate(categoryIdParamSchema), h(c.remove)); // Elimina una categoría [admin]

export default router;
