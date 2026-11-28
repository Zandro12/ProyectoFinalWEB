import { z } from 'zod';
import { storageService } from '../services/storage.service.js';
import { AppError } from '../utils/AppError.js';

export const presignImageSchema = z.object({
  body: z.object({
    mimetype: z.enum(['image/jpeg', 'image/png', 'image/webp', 'image/gif'], {
      error: 'Formato no soportado. Usa JPG, PNG, WEBP o GIF',
    }),
  }),
});

export const uploadController = {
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

  async presignImage(req, res) {
    const result = await storageService.createPresignedUploadUrl({
      mimetype: req.body.mimetype,
      userId: req.user._id.toString(),
    });
    res.json({ success: true, data: result });
  },
};
