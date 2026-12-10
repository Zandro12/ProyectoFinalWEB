import { Router } from 'express';
import { uploadController as c } from '../controllers/upload.controller.js';
import { asyncHandler as h } from '../utils/asyncHandler.js';
import { authenticate, authorize } from '../middlewares/auth.js';
import { uploadImageMiddleware } from '../middlewares/upload.js';
import { validate } from '../middlewares/validate.js';
import { presignImageSchema } from '../controllers/upload.controller.js';
import { ROLES } from '../utils/constants.js';

// Rutas de /api/uploads: subida de imágenes de eventos a Cloudflare R2. Solo organizer/admin.
const router = Router();

router.use(authenticate, authorize(ROLES.ORGANIZER, ROLES.ADMIN));

router.post('/image', uploadImageMiddleware, h(c.uploadImage)); // Sube el archivo directamente desde el backend (multipart) hacia R2
router.post('/presign', validate(presignImageSchema), h(c.presignImage)); // Genera una URL firmada para que el frontend suba el archivo directo a R2

export default router;
