import { z } from 'zod';
import { storageService } from '../services/storage.service.js';
import { AppError } from '../utils/AppError.js';

// Valida el mimetype solicitado para la URL firmada (solo formatos de imagen soportados).
export const presignImageSchema = z.object({
  body: z.object({
    mimetype: z.enum(['image/jpeg', 'image/png', 'image/webp', 'image/gif'], {
      error: 'Formato no soportado. Usa JPG, PNG, WEBP o GIF',
    }),
  }),
});

// Controller de /api/uploads: subida de imágenes de eventos a Cloudflare R2, ya sea
// directamente desde el backend o mediante una URL firmada para subir desde el cliente.
export const uploadController = {
  // Sube el archivo recibido (multipart, en memoria vía multer) directamente a R2.
  async uploadImage(req, res) {
    if (!req.file) throw AppError.badRequest('Debes adjuntar un archivo en el campo "image"');

    const result = await storageService.uploadEventImage({
      buffer: req.file.buffer,
      mimetype: req.file.mimetype,
      userId: req.user._id.toString(),
    });

    res.status(201).json({
      success: true,
      message: 'Imagen almacenada en Cloudflare R2',
      data: result,
    });
  },

  // Genera una URL firmada (PUT) para que el frontend suba la imagen directo a R2
  // sin pasar el binario por el backend.
  async presignImage(req, res) {
    const result = await storageService.createPresignedUploadUrl({
      mimetype: req.body.mimetype,
      userId: req.user._id.toString(),
    });
    res.json({ success: true, data: result });
  },
};
