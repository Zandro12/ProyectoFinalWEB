/**
 * Punto de entrada de la aplicación Express: arma el pipeline de middlewares
 * globales (seguridad, CORS, logging, parseo de body/cookies), monta todas
 * las rutas de la API bajo "/api" y registra el manejo de errores al final.
 * No levanta el servidor HTTP (eso lo hace server.js) para poder importar
 * "app" directamente en las pruebas con Supertest.
 */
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

// Todas las rutas de la API cuelgan de "/api" y pasan primero por el rate limiter general.
app.use('/api', apiLimiter, routes);

// Si ninguna ruta coincidió, responde 404; cualquier error lanzado antes cae en errorHandler.
app.use(notFound);
app.use(errorHandler);

export default app;
