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

const router = Router();

// Consultas públicas (si es admin autenticado puede incluir inactivas)
router.get('/', optionalAuthenticate, validate(listCategoriesSchema), h(c.list));
router.get('/:idOrSlug', optionalAuthenticate, h(c.getOne));

// Administración exclusiva para rol admin
router.post('/', authenticate, authorize(ROLES.ADMIN), validate(createCategorySchema), h(c.create));
router.patch('/:id', authenticate, authorize(ROLES.ADMIN), validate(updateCategorySchema), h(c.update));
router.delete('/:id', authenticate, authorize(ROLES.ADMIN), validate(categoryIdParamSchema), h(c.remove));

export default router;
