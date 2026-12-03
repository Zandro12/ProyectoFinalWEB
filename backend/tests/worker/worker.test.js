import { describe, test, expect } from '@jest/globals';
import worker from '../../../serverless/src/index.js';
import { buildCsv } from '../../../serverless/src/csv.js';
import { createMemoryBucket, WORKER_TOKEN } from '../helpers/fakeWorker.js';

const payload = (patch = {}) => ({
  format: 'pdf',
  generatedBy: 'Prueba',
  event: { id: 'abc123', title: 'Evento de prueba', date: new Date().toISOString(), location: 'Heredia', capacity: 10, availableSpots: 8, price: 1000, currency: 'CRC' },
  metrics: { confirmedReservations: 1 },
  reservations: [{ code: 'RES-1', userName: '=HYPERLINK("x")', userEmail: 'a@b.com', quantity: 2, totalPrice: 2000, currency: 'CRC', status: 'confirmed' }],
  ...patch,
});

const call = (body, { token = WORKER_TOKEN, method = 'POST', path = '/reports', env } = {}) => {
  const bucket = createMemoryBucket();
  const request = new Request(`http://worker${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: method === 'POST' ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined,
  });
  return worker
    .fetch(request, env || { REPORTS_BUCKET: bucket, REPORTS_WORKER_TOKEN: WORKER_TOKEN })
    .then((response) => ({ response, bucket }));
};

describe('Cloudflare Worker de reportes', () => {
  test('GET /health responde sin autenticación', async () => {
    const { response } = await call(null, { method: 'GET', path: '/health', token: null });
    expect(response.status).toBe(200);
    expect((await response.json()).status).toBe('ok');
  });

  test('rechaza peticiones sin token o con token incorrecto (401)', async () => {
    expect((await call(payload(), { token: null })).response.status).toBe(401);
    expect((await call(payload(), { token: 'incorrecto' })).response.status).toBe(401);
  });

  test('sin token configurado en el Worker rechaza todo', async () => {
    const { response } = await call(payload(), { env: { REPORTS_BUCKET: createMemoryBucket() } });
    expect(response.status).toBe(401);
  });

  test('genera un PDF válido y lo guarda en R2 bajo reports/<eventId>/', async () => {
    const { response, bucket } = await call(payload());
    expect(response.status).toBe(201);
    const body = await response.json();
    expect(body.key).toMatch(/^reports\/abc123\/.+\.pdf$/);
    const stored = bucket.objects.get(body.key);
    expect(stored.value.subarray(0, 5).toString()).toBe('%PDF-');
    expect(stored.value.toString('latin1')).toContain('%%EOF');
    expect(body.size).toBe(stored.value.length);
    expect(stored.options.httpMetadata.contentType).toBe('application/pdf');
  });

  test('genera un CSV con BOM y protección contra CSV injection', async () => {
    const { response, bucket } = await call(payload({ format: 'csv' }));
    expect(response.status).toBe(201);
    const { key } = await response.json();
    const text = bucket.objects.get(key).value.toString('utf8');
    expect(text.charCodeAt(0)).toBe(0xfeff);
    expect(text).toContain("'=HYPERLINK");
    expect(text).toContain('Evento de prueba');
  });

  test.each([
    ['formato inválido', { format: 'docx' }],
    ['sin título', { event: { id: 'abc' } }],
    ['id con caracteres peligrosos', { event: { id: '../x', title: 'T' } }],
    ['reservaciones no es lista', { reservations: 'x' }],
  ])('valida el contenido: %s -> 400', async (_, patch) => {
    expect((await call(payload(patch))).response.status).toBe(400);
  });

  test('JSON malformado -> 400, método incorrecto -> 405, ruta inexistente -> 404', async () => {
    expect((await call('{no es json')).response.status).toBe(400);
    expect((await call(null, { method: 'GET', path: '/reports' })).response.status).toBe(405);
    expect((await call(null, { method: 'GET', path: '/nada', token: null })).response.status).toBe(404);
  });

  test('buildCsv escapa comillas y comas', () => {
    const bytes = buildCsv({
      event: { title: 'Con "comillas", y comas' },
      reservations: [],
      metrics: {},
      generatedAt: 'ahora',
      generatedBy: 'x',
    });
    expect(Buffer.from(bytes).toString('utf8')).toContain('"Con ""comillas"", y comas"');
  });
});
