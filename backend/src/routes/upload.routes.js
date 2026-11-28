import { Router } from 'express';
import { uploadController as c } from '../controllers/upload.controller.js';
import { asyncHandler as h } from '../utils/asyncHandler.js';
import { authenticate, authorize } from '../middlewares/auth.js';
import { uploadImageMiddleware } from '../middlewares/upload.js';
import { validate } from '../middlewares/validate.js';
import { presignImageSchema } from '../controllers/upload.controller.js';
import { ROLES } from '../utils/constants.js';

const router = Router();

router.use(authenticate, authorize(ROLES.ORGANIZER, ROLES.ADMIN));

router.post('/image', uploadImageMiddleware, h(c.uploadImage));
router.post('/presign', validate(presignImageSchema), h(c.presignImage));

export default router;
