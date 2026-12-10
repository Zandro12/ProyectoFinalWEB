/**
 * Carga y centraliza todas las variables de entorno (.env) en un único
 * objeto "env", con valores por defecto seguros para desarrollo y
 * validación obligatoria de las variables críticas en producción.
 */
import 'dotenv/config';

const required = ['MONGODB_URI', 'JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET'];

// En producción se exige todo lo crítico; en desarrollo solo se avisa.
const missing = required.filter((key) => !process.env[key]);
if (missing.length) {
  const msg = `Faltan variables de entorno: ${missing.join(', ')}`;
  if (process.env.NODE_ENV === 'production') throw new Error(msg);
  console.warn(`[env] ${msg}`);
}

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd: process.env.NODE_ENV === 'production',
  isTest: process.env.NODE_ENV === 'test',
  port: Number(process.env.PORT) || 4000,
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  mongoUri: process.env.MONGODB_URI,

  jwt: {
    accessSecret: process.env.JWT_ACCESS_SECRET || 'dev_access_secret_cambiar',
    refreshSecret: process.env.JWT_REFRESH_SECRET || 'dev_refresh_secret_cambiar',
    accessExpires: process.env.JWT_ACCESS_EXPIRES || '15m',
    refreshExpires: process.env.JWT_REFRESH_EXPIRES || '7d',
  },

  // Secreto para firmar el contenido de los códigos QR de las entradas (HMAC-SHA256).
  // Si no se define TICKET_SECRET se reutiliza el secreto de acceso JWT.
  tickets: {
    secret:
      process.env.TICKET_SECRET ||
      process.env.JWT_ACCESS_SECRET ||
      'dev_ticket_secret_cambiar',
  },

  mail: {
    resendApiKey: process.env.RESEND_API_KEY,
    from: process.env.MAIL_FROM || 'EventHub <onboarding@resend.dev>',
  },

  google: {
    clientId: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    callbackUrl:
      process.env.GOOGLE_CALLBACK_URL || 'http://localhost:4000/api/auth/google/callback',
  },

  // Tareas programadas (cron jobs). Las expresiones se configuran por entorno.
  cron: {
    enabled: process.env.CRON_ENABLED !== 'false',
    timezone: process.env.CRON_TIMEZONE || 'America/Costa_Rica',
    // Reporte diario de eventos activos: por defecto todos los días a las 11:00 PM.
    reportsSchedule: process.env.CRON_REPORTS_SCHEDULE || '0 23 * * *',
    // Recordatorios: por defecto cada hora en punto.
    remindersSchedule: process.env.CRON_REMINDERS_SCHEDULE || '0 * * * *',
    reportFormat: process.env.CRON_REPORT_FORMAT === 'csv' ? 'csv' : 'pdf',
    // Se recuerdan los eventos que inician dentro de esta cantidad de horas.
    reminderWindowHours: Number(process.env.CRON_REMINDER_HOURS) || 24,
  },

  // Cloudflare Worker de reportes (función serverless en serverless/).
  reports: {
    workerUrl: (process.env.REPORTS_WORKER_URL || '').replace(/\/+$/, ''),
    workerToken: process.env.REPORTS_WORKER_TOKEN,
    timeoutMs: Number(process.env.REPORTS_WORKER_TIMEOUT_MS) || 20000,
  },

  r2: {
    accountId: process.env.R2_ACCOUNT_ID,
    accessKeyId: process.env.R2_ACCESS_KEY_ID,
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
    bucket: process.env.R2_BUCKET || 'eventhub',
    publicUrl: (process.env.R2_PUBLIC_URL || '').replace(/\/+$/, ''),
  },
};
