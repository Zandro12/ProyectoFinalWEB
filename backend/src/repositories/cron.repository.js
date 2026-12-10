import { CronLog } from '../models/CronLog.js';
import { Event } from '../models/Event.js';
import { Reservation } from '../models/Reservation.js';
import { EVENT_STATUS, RESERVATION_STATUS } from '../utils/constants.js';

// Repository para los cron jobs: registra la bitácora de ejecuciones (CronLog) y
// consulta los datos que las tareas programadas (recordatorios, reportes diarios) necesitan.
export const cronRepository = {
  // ---------- Bitácora de ejecuciones ----------
  // Crea el registro inicial de una ejecución (status: 'running').
  createLog: (data) => CronLog.create(data),

  // Actualiza el registro de ejecución al terminar (status final, mensaje, finishedAt).
  finishLog: (id, data) => CronLog.findByIdAndUpdate(id, { $set: data }, { returnDocument: 'after' }),

  // Una ejecución "running" reciente indica que otra instancia (o ejecución anterior) sigue en curso.
  findRunning: (job, since) => CronLog.findOne({ job, status: 'running', startedAt: { $gte: since } }),

  // Las ejecuciones "running" muy antiguas son restos de un cierre inesperado: se marcan como fallidas.
  closeStale: (job, before) =>
    CronLog.updateMany(
      { job, status: 'running', startedAt: { $lt: before } },
      { $set: { status: 'failed', finishedAt: new Date(), message: 'Ejecución interrumpida (el proceso se detuvo)' } }
    ),

  // Lista la bitácora de ejecuciones con paginación (para el panel admin de monitoreo de cron).
  async findPaginated({ filter = {}, skip = 0, limit = 10 }) {
    const [items, total] = await Promise.all([
      CronLog.find(filter).sort({ startedAt: -1, _id: -1 }).skip(skip).limit(limit),
      CronLog.countDocuments(filter),
    ]);
    return { items, total };
  },

  // ---------- Datos para las tareas ----------
  // Eventos activos: publicados y que aún no han iniciado.
  findActiveEvents: (now) =>
    Event.find({ status: EVENT_STATUS.PUBLISHED, date: { $gt: now } })
      .sort({ date: 1 })
      .select('_id title'),

  // Eventos publicados que inician entre ahora y el final de la ventana.
  findEventsStartingBefore: (now, until) =>
    Event.find({ status: EVENT_STATUS.PUBLISHED, date: { $gt: now, $lte: until } })
      .sort({ date: 1 })
      .select('title slug date endDate location modality status'),

  // Reservaciones confirmadas de un evento a las que aún no se les ha enviado el recordatorio.
  findPendingReminders: (eventId) =>
    Reservation.find({
      event: eventId,
      status: RESERVATION_STATUS.CONFIRMED,
      reminderSentAt: null,
    }).populate({ path: 'user', select: 'name email' }),

  /**
   * Reclama el recordatorio de forma ATÓMICA: solo una ejecución puede pasar de reminderSentAt=null a una fecha.
   * Así, aunque dos procesos corran a la vez, cada asistente recibe un único correo.
   */
  claimReminder: (reservationId) =>
    Reservation.findOneAndUpdate(
      { _id: reservationId, status: RESERVATION_STATUS.CONFIRMED, reminderSentAt: null },
      { $set: { reminderSentAt: new Date() } },
      { returnDocument: 'after' }
    ),

  // Si el correo falló, se libera la marca para reintentar en la siguiente ejecución.
  releaseReminder: (reservationId) =>
    Reservation.updateOne({ _id: reservationId }, { $set: { reminderSentAt: null } }),
};
