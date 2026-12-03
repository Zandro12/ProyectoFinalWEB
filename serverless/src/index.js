/**
 * Cloudflare Worker de reportes de EventHub (RC-01, RC-02 y RC-03).
 *
 * Flujo:
 *  1. Recibe por HTTP (POST /reports) los datos del evento, sus reservaciones y métricas en JSON.
 *  2. Valida el token compartido y el contenido.
 *  3. Genera un PDF válido o un CSV.
 *  4. Guarda el archivo en Cloudflare R2 (carpeta reports/) mediante el binding REPORTS_BUCKET.
 *  5. Devuelve { key, format, generatedAt, size } para consultar el resultado.
 */
import { buildCsv } from './csv.js';
import { buildPdf } from './pdf.js';

const MAX_BODY_BYTES = 5 * 1024 * 1024;
const MAX_RESERVATIONS = 5000;
const FORMATS = {
  pdf: { ext: 'pdf', contentType: 'application/pdf' },
  csv: { ext: 'csv', contentType: 'text/csv; charset=utf-8' },
};

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });

const fail = (status, message) => json({ success: false, message }, status);

/** Comparación en tiempo constante (compara hashes SHA-256 para igualar longitudes). */
async function safeEqual(a, b) {
  const enc = new TextEncoder();
  const [ha, hb] = await Promise.all([
    crypto.subtle.digest('SHA-256', enc.encode(a)),
    crypto.subtle.digest('SHA-256', enc.encode(b)),
  ]);
  const x = new Uint8Array(ha);
  const y = new Uint8Array(hb);
  let diff = 0;
  for (let i = 0; i < x.length; i += 1) diff |= x[i] ^ y[i];
  return diff === 0;
}

async function isAuthorized(request, env) {
  const expected = env.REPORTS_WORKER_TOKEN;
  if (!expected) return false; // sin token configurado el Worker rechaza todo (falla de forma segura)
  const header = request.headers.get('Authorization') || '';
  const match = header.match(/^Bearer\s+(.+)$/i);
  return match ? safeEqual(match[1].trim(), expected) : false;
}

function validatePayload(payload) {
  if (!payload || typeof payload !== 'object') return 'El cuerpo debe ser un objeto JSON';
  if (!FORMATS[payload.format]) return 'El formato debe ser "pdf" o "csv"';
  const event = payload.event;
  if (!event || typeof event !== 'object' || !event.id || !event.title) {
    return 'Faltan los datos del evento (id y title)';
  }
  if (!/^[a-zA-Z0-9_-]{1,64}$/.test(String(event.id))) return 'El id del evento no es válido';
  if (!Array.isArray(payload.reservations)) return 'Las reservaciones deben enviarse como una lista';
  if (payload.reservations.length > MAX_RESERVATIONS) {
    return `Máximo ${MAX_RESERVATIONS} reservaciones por reporte`;
  }
  return null;
}

async function generateReport(request, env) {
  if (!env.REPORTS_BUCKET) return fail(500, 'El bucket R2 (REPORTS_BUCKET) no está configurado');

  const declaredLength = Number(request.headers.get('Content-Length') || 0);
  if (declaredLength > MAX_BODY_BYTES) return fail(413, 'La solicitud es demasiado grande');

  let payload;
  try {
    const text = await request.text();
    if (text.length > MAX_BODY_BYTES) return fail(413, 'La solicitud es demasiado grande');
    payload = JSON.parse(text);
  } catch {
    return fail(400, 'El cuerpo no es un JSON válido');
  }

  const problem = validatePayload(payload);
  if (problem) return fail(400, problem);

  const spec = FORMATS[payload.format];
  const generatedAt = new Date().toISOString();
  const data = {
    event: payload.event,
    reservations: payload.reservations,
    metrics: payload.metrics || {},
    generatedAt,
    generatedBy: payload.generatedBy || 'EventHub',
  };

  const bytes = payload.format === 'pdf' ? buildPdf(data) : buildCsv(data);

  const random = crypto.randomUUID().slice(0, 8);
  const stamp = generatedAt.replace(/[-:T]/g, '').slice(0, 14);
  const key = `reports/${payload.event.id}/${stamp}-${random}.${spec.ext}`;

  await env.REPORTS_BUCKET.put(key, bytes, {
    httpMetadata: { contentType: spec.contentType },
    customMetadata: { eventId: String(payload.event.id), generatedAt, format: payload.format },
  });

  return json({ key, format: payload.format, generatedAt, size: bytes.byteLength }, 201);
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);

    // Verificación de estado sin autenticación (no expone datos).
    if (request.method === 'GET' && pathname === '/health') {
      return json({ status: 'ok', service: 'eventhub-reports', time: new Date().toISOString() });
    }

    if (pathname === '/reports') {
      if (request.method !== 'POST') return fail(405, 'Método no permitido');
      if (!(await isAuthorized(request, env))) return fail(401, 'Token no autorizado');
      try {
        return await generateReport(request, env);
      } catch (err) {
        console.error('[reports] Error generando el reporte:', err);
        return fail(500, 'No se pudo generar el reporte');
      }
    }

    return fail(404, 'Ruta no encontrada');
  },
};
