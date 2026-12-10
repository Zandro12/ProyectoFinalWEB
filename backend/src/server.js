/**
 * Arranque real del servidor: conecta MongoDB, levanta el servidor HTTP con
 * la app de Express, inicia los cron jobs y registra el cierre ordenado
 * (graceful shutdown) ante señales del sistema operativo.
 */
import app from './app.js';
import { env } from './config/env.js';
import { connectDB, disconnectDB } from './config/db.js';
import { startCronJobs, stopCronJobs } from './jobs/scheduler.js';

async function start() {
  await connectDB();
  const server = app.listen(env.port, () => {
    console.log(`[server] http://localhost:${env.port}/api/health (${env.nodeEnv})`);
  });

  // Tareas programadas (reportes diarios y recordatorios). No se activan en NODE_ENV=test.
  startCronJobs();

  // Al recibir SIGINT/SIGTERM: detiene los cron jobs, cierra el servidor HTTP
  // y sólo entonces cierra la conexión a MongoDB, para no cortar peticiones en curso.
  const shutdown = async (signal) => {
    console.log(`[server] ${signal} recibido, cerrando...`);
    stopCronJobs();
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

start().catch((err) => {
  console.error('[server] No se pudo iniciar:', err.message);
  process.exit(1);
});
