// Service de almacenamiento: integra Cloudflare R2 (compatible con la API S3)
// para subir imágenes de eventos y archivos de reportes, y para emitir URLs
// pre-firmadas de subida/descarga temporales sin exponer las credenciales.
import crypto from 'node:crypto';
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

// Tipos de imagen permitidos para portadas de evento. "check" valida los
// primeros bytes del archivo (magic bytes) para confirmar que el contenido
// real coincide con el mimetype declarado, no solo la extensión/encabezado HTTP.
const ALLOWED_IMAGES = {
  'image/jpeg': { ext: 'jpg', check: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  'image/png': {
    ext: 'png',
    check: (b) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47,
  },
  'image/webp': {
    ext: 'webp',
    check: (b) =>
      b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP',
  },
  'image/gif': { ext: 'gif', check: (b) => b.subarray(0, 4).toString() === 'GIF8' },
};

let cachedClient = null;

// Crea (y cachea) el cliente S3 apuntando al endpoint de R2; evita reconstruirlo en cada llamada.
function getR2Client() {
  if (cachedClient) return cachedClient;
  const { accountId, accessKeyId, secretAccessKey } = env.r2;
  if (!accountId || !accessKeyId || !secretAccessKey) {
    throw new AppError('El servicio de almacenamiento R2 no está configurado', 503);
  }
  cachedClient = new S3Client({
    region: 'auto',
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId, secretAccessKey },
  });
  return cachedClient;
}

// Arma la URL pública de un objeto: usa el dominio público configurado si existe, o el del bucket R2 por defecto.
function buildPublicUrl(key) {
  if (env.r2.publicUrl) return `${env.r2.publicUrl}/${key}`;
  return `https://${env.r2.bucket}.${env.r2.accountId}.r2.cloudflarestorage.com/${key}`;
}

export const storageService = {
  ALLOWED_IMAGE_MIMES: Object.keys(ALLOWED_IMAGES),

  /** Indica si las credenciales de R2 están presentes en el entorno. */
  isConfigured() {
    return Boolean(env.r2.accountId && env.r2.accessKeyId && env.r2.secretAccessKey);
  },

  /**
   * Valida firma binaria (magic bytes) y sube una imagen de evento a Cloudflare R2.
   */
  async uploadEventImage({ buffer, mimetype, userId }) {
    const spec = ALLOWED_IMAGES[mimetype];
    if (!spec) {
      throw AppError.badRequest('Formato no soportado. Usa JPG, PNG, WEBP o GIF');
    }
    if (!buffer || buffer.length < 12 || !spec.check(buffer)) {
      throw AppError.badRequest('El contenido del archivo no corresponde a una imagen válida');
    }

    const key = `events/${userId}/${Date.now()}-${crypto.randomBytes(8).toString('hex')}.${spec.ext}`;
    await this.uploadBuffer({ buffer, key, contentType: mimetype });
    return { key, url: buildPublicUrl(key) };
  },

  /**
   * Sube cualquier buffer a R2 (reutilizable también para reportes PDF/CSV generados por cron/worker).
   */
  async uploadBuffer({ buffer, key, contentType }) {
    const client = getR2Client();
    await client.send(
      new PutObjectCommand({
        Bucket: env.r2.bucket,
        Key: key,
        Body: buffer,
        ContentType: contentType,
      })
    );
    return { key, url: buildPublicUrl(key) };
  },

  /**
   * Genera una URL pre-firmada temporal de subida directa (PUT) a R2.
   */
  async createPresignedUploadUrl({ mimetype, folder = 'events', userId, expiresIn = 300 }) {
    const spec = ALLOWED_IMAGES[mimetype];
    if (!spec) throw AppError.badRequest('Formato no soportado. Usa JPG, PNG, WEBP o GIF');

    const client = getR2Client();
    const key = `${folder}/${userId}/${Date.now()}-${crypto.randomBytes(8).toString('hex')}.${spec.ext}`;
    const command = new PutObjectCommand({
      Bucket: env.r2.bucket,
      Key: key,
      ContentType: mimetype,
    });
    const uploadUrl = await getSignedUrl(client, command, { expiresIn });
    return { key, uploadUrl, publicUrl: buildPublicUrl(key), expiresIn };
  },

  /**
   * Genera una URL pre-firmada temporal de lectura (GET) para documentos privados (ej. reportes).
   */
  async createPresignedDownloadUrl(key, expiresIn = 900) {
    const client = getR2Client();
    const command = new GetObjectCommand({ Bucket: env.r2.bucket, Key: key });
    return getSignedUrl(client, command, { expiresIn });
  },

  /** Elimina un objeto de R2 (ej. imagen reemplazada); si falla, solo queda advertido en consola, no rompe el flujo. */
  async deleteObject(key) {
    if (!key || !this.isConfigured()) return;
    try {
      const client = getR2Client();
      await client.send(new DeleteObjectCommand({ Bucket: env.r2.bucket, Key: key }));
    } catch (err) {
      console.warn(`[r2] No se pudo eliminar ${key}:`, err.message);
    }
  },
};
