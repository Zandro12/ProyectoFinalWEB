import mongoose from 'mongoose';

/**
 * Registro de ejecución de un cron job (ver backend/src/jobs/scheduler.js).
 * Se usa para auditar y mostrar en el panel admin el historial de corridas
 * (automáticas por reloj o disparadas manualmente).
 */
export const CRON_JOBS = Object.freeze({
  DAILY_REPORTS: 'daily-reports',
  EVENT_REMINDERS: 'event-reminders',
});
export const CRON_JOB_VALUES = Object.values(CRON_JOBS);
export const CRON_STATUS_VALUES = ['running', 'success', 'partial', 'failed'];
export const CRON_TRIGGER_VALUES = ['schedule', 'manual'];

const cronLogSchema = new mongoose.Schema(
  {
    job: { type: String, enum: CRON_JOB_VALUES, required: true },
    // "schedule" = lo disparó el reloj automáticamente; "manual" = un admin lo ejecutó para una demostración.
    trigger: { type: String, enum: CRON_TRIGGER_VALUES, default: 'schedule' },
    status: { type: String, enum: CRON_STATUS_VALUES, default: 'running' },
    startedAt: { type: Date, default: Date.now },
    finishedAt: { type: Date, default: null },
    durationMs: { type: Number, default: 0 },
    // Resultado numérico de la ejecución (varía según la tarea).
    summary: { type: mongoose.Schema.Types.Mixed, default: {} },
    // Detalle por evento o reservación con error (se limita para no crecer sin control).
    errors: { type: [String], default: [] },
    message: { type: String, default: '' },
  },
  {
    timestamps: true,
    suppressReservedKeysWarning: true, // el campo "errors" es intencional (lista de errores de la ejecución)
    toJSON: {
      virtuals: true,
      versionKey: false,
      transform: (doc, ret) => {
        delete ret.id;
        return ret;
      },
    },
  }
);

// Índices para las consultas típicas: historial por job y listado general reciente.
cronLogSchema.index({ job: 1, startedAt: -1 });
cronLogSchema.index({ startedAt: -1 });

export const CronLog = mongoose.model('CronLog', cronLogSchema);
