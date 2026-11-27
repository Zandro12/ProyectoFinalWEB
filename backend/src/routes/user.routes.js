import { Router } from 'express';
import { userController as c } from '../controllers/user.controller.js';
import { asyncHandler as h } from '../utils/asyncHandler.js';
import { validate } from '../middlewares/validate.js';
import { authenticate, authorize } from '../middlewares/auth.js';
import { ROLES } from '../utils/constants.js';
import {
  listUsersSchema,
  userIdParamSchema,
  updateUserRoleSchema,
  updateUserStatusSchema,
} from '../validators/user.validator.js';

const router = Router();

// Todas las rutas de gestión de usuarios requieren rol administrador.
router.use(authenticate, authorize(ROLES.ADMIN));

router.get('/', validate(listUsersSchema), h(c.list));
router.get('/:id', validate(userIdParamSchema), h(c.getById));
router.patch('/:id/role', validate(updateUserRoleSchema), h(c.updateRole));
router.patch('/:id/status', validate(updateUserStatusSchema), h(c.updateStatus));

export default router;
