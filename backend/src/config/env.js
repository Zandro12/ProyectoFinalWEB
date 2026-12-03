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
