/**
 * Programador de tareas periódicas (node-cron): reportes diarios automáticos
 * y recordatorios de eventos próximos. Cada ejecución queda registrada en
 * CronLog a través de cron.service.js, tanto si corre por horario como manual.
 */
import cron from 'node-cron';
import { env } from '../config/env.js';
import { CRON_JOBS } from '../models/CronLog.js';
import { runCronJob } from '../services/cron.service.js';

let tasks = []; // tareas de node-cron actualmente registradas

/**
 * Registra las tareas programadas con node-cron. Se llama una sola vez al iniciar el servidor.
 * No se activan en NODE_ENV=test ni si CRON_ENABLED=false. Acepta `overrides` para pruebas.
 */
export function startCronJobs(overrides = {}) {
  const config = { ...env.cron, ...overrides };
  if (env.isTest && !overrides.force) return [];
  if (!config.enabled) {
    console.log('[cron] Tareas programadas desactivadas (CRON_ENABLED=false)');
    return [];
  }
  if (tasks.length) return tasks; // ya registradas

  const definitions = [
    { job: CRON_JOBS.DAILY_REPORTS, expression: config.reportsSchedule },
    { job: CRON_JOBS.EVENT_REMINDERS, expression: config.remindersSchedule },
  ];

  for (const { job, expression } of definitions) {
    if (!cron.validate(expression)) {
      console.error(`[cron] Expresión inválida para ${job}: "${expression}". La tarea no se registró`);
      continue;
    }
    const task = cron.schedule(
      expression,
      () => {
        // runCronJob no lanza; el catch es una red de seguridad extra.
        runCronJob(job, { trigger: 'schedule' }).catch((err) => console.error(`[cron] ${job}:`, err.message));
      },
      { timezone: config.timezone, name: job, noOverlap: true }
    );
    tasks.push(task);
    console.log(`[cron] ${job} programada: "${expression}" (${config.timezone})`);
  }
  return tasks;
}

/** Detiene y limpia todas las tareas registradas (usado en el apagado ordenado del servidor y en pruebas). */
export function stopCronJobs() {
  for (const task of tasks) task.stop();
  tasks = [];
}
