import { describe, test, expect, beforeAll, afterAll, beforeEach } from '@jest/globals';
import request from 'supertest';
import app from '../../src/app.js';
import { Report } from '../../src/models/Report.js';
import { Reservation } from '../../src/models/Reservation.js';
import { CronLog } from '../../src/models/CronLog.js';
import { env } from '../../src/config/env.js';
import { connectTestDB, clearTestDB, dropTestDB } from '../helpers/db.js';
import { createUser, createEvent, bearer, hoursFromNow } from '../helpers/factories.js';
import { startFakeWorker, WORKER_TOKEN } from '../helpers/fakeWorker.js';

let organizer, admin, attendee, event, worker;

beforeAll(async () => {
  await connectTestDB('eventhub_test_dashboard');
  worker = await startFakeWorker();
});
afterAll(async () => {
  await worker.close();
  await dropTestDB();
});
beforeEach(async () => {
  await clearTestDB();
  worker.setMode('ok');
  worker.state.calls = 0;
  env.reports.workerUrl = worker.url;
  env.reports.workerToken = WORKER_TOKEN;
  env.reports.timeoutMs = 1000;
  organizer = await createUser({ role: 'organizer' });
  admin = await createUser({ role: 'admin' });
  attendee = await createUser();
  event = await createEvent({ organizer, capacity: 10, price: 1000 });
  await request(app).post('/api/reservations').set(bearer(attendee)).send({ eventId: String(event._id), quantity: 2 });
});

const get = (url, user) => request(app).get(url).set(bearer(user));

describe('dashboards', () => {
  test('organizador: métricas solo de sus eventos', async () => {
    const other = await createUser({ role: 'organizer' });
    await createEvent({ organizer: other });
    const res = await get('/api/dashboard/organizer', organizer);
    expect(res.status).toBe(200);
    expect(JSON.stringify(res.body.data)).toContain('1000');
  });

  test('admin: estadísticas globales y listados', async () => {
    expect((await get('/api/dashboard/admin', admin)).status).toBe(200);
    const events = await get('/api/dashboard/admin/events', admin);
    expect(events.body.data.items.length).toBeGreaterThan(0);
    const reservations = await get('/api/dashboard/admin/reservations', admin);
    expect(reservations.body.data.pagination.total).toBe(1);
  });

  test('Zod: parámetros de consulta inválidos -> 400', async () => {
    expect((await get('/api/dashboard/admin/events?page=0', admin)).status).toBe(400);
    expect((await get('/api/dashboard/admin/reservations?status=raro', admin)).status).toBe(400);
  });
});

describe('reportes (Worker real + R2 simulado)', () => {
  const generate = (user, id, body = {}) =>
    request(app).post(`/api/reports/events/${id}`).set(bearer(user)).send(body);

  test('genera un PDF, lo registra y el Worker lo guarda en R2', async () => {
    const res = await generate(organizer, event._id, { format: 'pdf' });
    expect(res.status).toBe(201);
    const { report } = res.body.data;
    expect(report.key).toMatch(new RegExp(`^reports/${event._id}/.+\\.pdf$`));
    expect(await Report.countDocuments({ event: event._id })).toBe(1);
    expect(worker.bucket.objects.get(report.key).value.subarray(0, 5).toString()).toBe('%PDF-');
    // El Worker recibe los datos reales de MongoDB.
    expect(worker.state.lastBody.reservations).toHaveLength(1);
    expect(worker.state.lastBody.metrics.reservedSpots).toBe(2);
  });

  test('genera un CSV', async () => {
    const res = await generate(organizer, event._id, { format: 'csv' });
    expect(res.status).toBe(201);
    expect(res.body.data.report.format).toBe('csv');
  });

  test('Zod: formato inválido -> 400; evento inexistente -> 404', async () => {
    expect((await generate(organizer, event._id, { format: 'xlsx' })).status).toBe(400);
    expect((await generate(organizer, 'c'.repeat(24))).status).toBe(404);
  });

  test('el Worker caído da 502 y no se registra el reporte', async () => {
    worker.setMode('error');
    const res = await generate(organizer, event._id);
    expect(res.status).toBe(502);
    expect(await Report.countDocuments()).toBe(0);
  });

  test('el Worker lento da 504 (timeout)', async () => {
    worker.setMode('slow');
    expect((await generate(organizer, event._id)).status).toBe(504);
  });

  test('una llave que no corresponde al evento se rechaza (502)', async () => {
    worker.setMode('foreign-key');
    expect((await generate(organizer, event._id)).status).toBe(502);
    expect(await Report.countDocuments()).toBe(0);
  });

  test('token incorrecto hacia el Worker -> 502; sin configurar -> 503', async () => {
    env.reports.workerToken = 'otro-token';
    expect((await generate(organizer, event._id)).status).toBe(502);
    env.reports.workerUrl = '';
    expect((await generate(organizer, event._id)).status).toBe(503);
  });

  test('listado propio y descarga con permisos (sin R2 configurado -> 503)', async () => {
    await generate(organizer, event._id);
    const mine = await get('/api/reports/mine', organizer);
    expect(mine.body.data.items).toHaveLength(1);
    const other = await createUser({ role: 'organizer' });
    expect((await get('/api/reports/mine', other)).body.data.items).toHaveLength(0);
    const id = mine.body.data.items[0]._id;
    expect((await get(`/api/reports/${id}/download`, other)).status).toBe(403);
    expect((await get(`/api/reports/${id}/download`, organizer)).status).toBe(503);
  });
});

describe('cron jobs', () => {
  const run = (job) => request(app).post(`/api/dashboard/cron-jobs/${job}/run`).set(bearer(admin));

  test('reporte diario: genera un reporte por evento activo y deja evidencia en CronLog', async () => {
    const res = await run('daily-reports');
    expect(res.status).toBe(200);
    const log = await CronLog.findOne({ job: 'daily-reports' });
    expect(log).toMatchObject({ trigger: 'manual', status: 'success' });
    expect(log.summary.reportsGenerated).toBe(1);
    expect(await Report.countDocuments({ source: 'cron' })).toBe(1);
  });

  test('si el Worker falla el job queda como failed/partial sin tumbar el servidor', async () => {
    worker.setMode('error');
    const res = await run('daily-reports');
    expect(res.status).toBe(200);
    const log = await CronLog.findOne({ job: 'daily-reports' });
    expect(['failed', 'partial']).toContain(log.status);
    expect(log.errors.length).toBeGreaterThan(0);
  });

  test('recordatorios: un correo por reservación, sin duplicar en la segunda corrida', async () => {
    const { Event } = await import('../../src/models/Event.js');
    await Event.updateOne({ _id: event._id }, { date: hoursFromNow(5) });
    await run('event-reminders');
    const first = await CronLog.findOne({ job: 'event-reminders' }).sort({ createdAt: -1 });
    expect(first.summary.remindersSent).toBe(1);
    expect((await Reservation.findOne({ event: event._id })).reminderSentAt).toBeTruthy();

    await run('event-reminders');
    const second = await CronLog.findOne({ job: 'event-reminders' }).sort({ createdAt: -1 });
    expect(second.summary.remindersSent).toBe(0);
  });

  test('tarea desconocida -> 400 y el historial es consultable por el admin', async () => {
    expect((await run('inventada')).status).toBe(400);
    await run('event-reminders');
    const logs = await get('/api/dashboard/cron-logs', admin);
    expect(logs.status).toBe(200);
    expect(logs.body.data.items.length).toBeGreaterThan(0);
    expect(logs.body.data.schedules.jobs).toHaveLength(2);
  });
});
