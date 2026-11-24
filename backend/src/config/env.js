import 'dotenv/config';

const required = ['MONGODB_URI'];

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
  port: Number(process.env.PORT) || 4000,
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  mongoUri: process.env.MONGODB_URI,
};
