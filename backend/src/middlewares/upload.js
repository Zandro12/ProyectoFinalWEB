/**
 * Middleware de subida de imágenes (Multer): guarda el archivo en memoria
 * (no en disco) para luego pasarlo tal cual al storage.service, que lo sube
 * a Cloudflare R2. Rechaza archivos que no sean imágenes o que superen 5 MB.
 */
import multer from 'multer';
import { storageService } from '../services/storage.service.js';
import { AppError } from '../utils/AppError.js';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

/** Middleware Express listo para usar en una ruta: procesa un único campo "image" del form-data. */
export const uploadImageMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_IMAGE_BYTES, files: 1 },
  fileFilter: (req, file, cb) => {
    if (!storageService.ALLOWED_IMAGE_MIMES.includes(file.mimetype)) {
      return cb(AppError.badRequest('Formato no soportado. Usa JPG, PNG, WEBP o GIF'));
    }
    cb(null, true);
  },
}).single('image');
