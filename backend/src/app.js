import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import { env } from './config/env.js';
import { apiLimiter } from './middlewares/rateLimiter.js';
import { notFound, errorHandler } from './middlewares/errorHandler.js';
import routes from './routes/index.js';

const app = express();

app.set('trust proxy', 1); // necesario tras proxies (Render, Cloudflare, etc.)

app.use(helmet()); // cabeceras HTTP de seguridad
app.use(
  cors({
    origin: env.clientUrl,
    credentials: true, // permite cookies (refresh token)
  })
);
app.use(morgan(env.isProd ? 'combined' : 'dev', { skip: () => env.isTest })); // logging (apagado en pruebas)
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

app.use('/api', apiLimiter, routes);

app.use(notFound);
app.use(errorHandler);

export default app;
