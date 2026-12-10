// Service de reportes: arma los datos de un evento, los envía al Worker
// serverless de Cloudflare (que genera el PDF/CSV y lo guarda en R2) y
// expone URLs firmadas temporales para descargarlos.
import { env } from '../config/env.js';
import { Reservation } from '../models/Reservation.js';
import { eventRepository } from '../repositories/event.repository.js';
import { reportRepository } from '../repositories/report.repository.js';
import { dashboardRepository } from '../repositories/dashboard.repository.js';
import { storageService } from './storage.service.js';
import { AppError } from '../utils/AppError.js';
import { RESERVATION_STATUS, ROLES } from '../utils/constants.js';
import { parsePagination, buildPaginatedResponse } from '../utils/pagination.js';

const MAX_REPORT_RESERVATIONS = 5000; // mismo límite que valida el Worker
const DOWNLOAD_URL_TTL = 900; // 15 minutos

const idOf = (value) => String(value?._id || value);

/**
 * Consulta MongoDB y arma el JSON que recibe el Worker: datos del evento, reservaciones y métricas.
 */
async function buildPayload(event, format, generatedByName) {
  const organizer = event.organizer?.name
    ? event.organizer
    : (await eventRepository.findById(event._id, { populate: true }))?.organizer;

  const reservations = await Reservation.find({ event: event._id })
    .sort({ createdAt: -1 })
    .limit(MAX_REPORT_RESERVATIONS)
    .populate({ path: 'user', select: 'name email' })
    .lean();

  const [stats] = await dashboardRepository.perEventReservationStats([event._id]);
  const cancelled = await Reservation.aggregate([
    { $match: { event: event._id, status: RESERVATION_STATUS.CANCELLED } },
    { $group: { _id: null, count: { $sum: 1 } } },
  ]);

  const reservedSpots = Math.max(0, event.capacity - event.availableSpots);
  const metrics = {
    confirmedReservations: stats?.reservations || 0,
    cancelledReservations: cancelled[0]?.count || 0,
    reservedSpots,
    capacity: event.capacity,
    occupancyPercent: event.capacity > 0 ? Math.round((reservedSpots / event.capacity) * 1000) / 10 : 0,
    estimatedRevenue: stats?.revenue || 0,
  };

  return {
    metrics,
    payload: {
      format,
      generatedBy: generatedByName,
      event: {
        id: String(event._id),
        title: event.title,
        date: event.date,
        location: event.location,
        status: event.status,
        organizerName: organizer?.name || '',
        capacity: event.capacity,
        availableSpots: event.availableSpots,
        price: event.price,
        currency: event.currency,
      },
      metrics,
      reservations: reservations.map((r) => ({
        code: r.code,
        userName: r.user?.name || '',
        userEmail: r.user?.email || '',
        quantity: r.quantity,
        totalPrice: r.totalPrice,
        currency: r.currency,
        status: r.status,
        createdAt: r.createdAt,
        cancelledAt: r.cancelledAt,
      })),
    },
  };
}

/**
 * Invoca por HTTP al Cloudflare Worker (API Gateway + función serverless) y valida su respuesta.
 */
async function callWorker(payload, eventId) {
  const { workerUrl, workerToken, timeoutMs } = env.reports;
  if (!workerUrl || !workerToken) {
    throw new AppError('El servicio de reportes no está configurado (REPORTS_WORKER_URL / REPORTS_WORKER_TOKEN)', 503);
  }

  let response;
  try {
    response = await fetch(`${workerUrl}/reports`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${workerToken}` },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    const timedOut = err.name === 'TimeoutError' || err.name === 'AbortError';
    throw new AppError(
      timedOut ? 'El servicio de reportes tardó demasiado en responder' : 'No se pudo contactar al servicio de reportes',
      504
    );
  }

  let body = null;
  try {
    body = await response.json();
  } catch {
    // respuesta sin JSON: se maneja abajo
  }

  if (!response.ok) {
    console.error(`[reports] El Worker respondió ${response.status}:`, body?.message);
    throw new AppError('El servicio de reportes no pudo generar el archivo', 502);
  }

  // Nunca se confía ciegamente en la respuesta: la llave debe corresponder a este evento y formato.
  const expectedPrefix = `reports/${eventId}/`;
  if (
    !body ||
    typeof body.key !== 'string' ||
    !body.key.startsWith(expectedPrefix) ||
    body.key.includes('..') ||
    body.format !== payload.format ||
    !Number.isFinite(body.size)
  ) {
    throw new AppError('El servicio de reportes devolvió una respuesta inválida', 502);
  }
  return body;
}

// Genera una URL firmada (expira en DOWNLOAD_URL_TTL segundos) para descargar el objeto desde R2.
async function downloadInfo(key) {
  if (!storageService.isConfigured()) return { downloadUrl: null, expiresIn: 0 };
  const downloadUrl = await storageService.createPresignedDownloadUrl(key, DOWNLOAD_URL_TTL);
  return { downloadUrl, expiresIn: DOWNLOAD_URL_TTL };
}

export const reportService = {
  /**
   * Genera un reporte PDF/CSV de un evento: consulta Mongo, invoca al Worker, registra el metadato y
   * entrega una URL firmada temporal. Lo usan el endpoint manual y el cron job (source 'cron').
   */
  async generateForEvent({ eventId, format = 'pdf', user = null, source = 'manual' }) {
    const event = await eventRepository.findById(eventId, { populate: true });
    if (!event) throw AppError.notFound('Evento no encontrado');

    if (user && user.role !== ROLES.ADMIN && idOf(event.organizer) !== idOf(user._id)) {
      throw AppError.forbidden('Solo el organizador del evento o un administrador puede generar reportes');
    }

    const { payload, metrics } = await buildPayload(event, format, user?.name || 'Proceso automático');
    const result = await callWorker(payload, String(event._id));

    const report = await reportRepository.create({
      event: event._id,
      organizer: event.organizer?._id || event.organizer,
      generatedBy: user?._id || null,
      source,
      format: result.format,
      key: result.key,
      size: result.size,
      generatedAt: new Date(result.generatedAt || Date.now()),
      metrics,
    });

    return { report, event, metrics, ...(await downloadInfo(report.key)) };
  },

  // Reportes del organizador (los suyos y los del cron job); el admin ve todos.
  async listMine(query = {}, currentUser) {
    const { page, limit, skip } = parsePagination(query, { defaultLimit: 10, maxLimit: 50 });
    const filter = currentUser.role === ROLES.ADMIN ? {} : { organizer: currentUser._id };
    if (query.event) filter.event = query.event;
    if (query.format) filter.format = query.format;

    const { items, total } = await reportRepository.findPaginated({ filter, skip, limit });
    return buildPaginatedResponse({ items, total, page, limit });
  },

  // Nueva URL firmada temporal para descargar un reporte ya generado.
  async getDownload(id, currentUser) {
    const report = await reportRepository.findById(id);
    if (!report) throw AppError.notFound('Reporte no encontrado');
    if (currentUser.role !== ROLES.ADMIN && idOf(report.organizer) !== idOf(currentUser._id)) {
      throw AppError.forbidden('No tienes permisos para descargar este reporte');
    }
    const info = await downloadInfo(report.key);
    if (!info.downloadUrl) throw new AppError('El almacenamiento R2 no está configurado', 503);
    return { report, ...info };
  },
};
