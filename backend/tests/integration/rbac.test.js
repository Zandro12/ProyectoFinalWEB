import { describe, test, expect, beforeAll, afterAll, beforeEach } from '@jest/globals';
import request from 'supertest';
import app from '../../src/app.js';
import { connectTestDB, clearTestDB, dropTestDB } from '../helpers/db.js';
import { createUser, createEvent, createCategory, bearer } from '../helpers/factories.js';

let attendee, organizer, otherOrganizer, admin, event;

beforeAll(() => connectTestDB('eventhub_test_rbac'));
afterAll(dropTestDB);
beforeEach(async () => {
  await clearTestDB();
  [attendee, organizer, otherOrganizer, admin] = await Promise.all([
    createUser({ role: 'attendee' }),
    createUser({ role: 'organizer' }),
    createUser({ role: 'organizer' }),
    createUser({ role: 'admin' }),
  ]);
  event = await createEvent({ organizer });
});

const as = (method, url, user) => request(app)[method](url).set(bearer(user));

describe('RBAC por rol', () => {
  test('el asistente no puede crear eventos (403)', async () => {
    const category = await createCategory();
    const res = await as('post', '/api/events', attendee).send({
      title: 'Evento nuevo', description: 'Descripción suficientemente larga', category: String(category._id),
      location: 'Cartago', date: new Date(Date.now() + 86400000).toISOString(), capacity: 10,
    });
    expect(res.status).toBe(403);
  });

  test('el organizador crea eventos y queda como responsable', async () => {
    const category = await createCategory();
    const res = await as('post', '/api/events', organizer).send({
      title: 'Evento nuevo', description: 'Descripción suficientemente larga', category: String(category._id),
      location: 'Cartago', date: new Date(Date.now() + 86400000).toISOString(), capacity: 10, status: 'published',
    });
    expect(res.status).toBe(201);
    expect(String(res.body.data.event.organizer._id || res.body.data.event.organizer)).toBe(String(organizer._id));
  });

  test('solo el admin gestiona categorías', async () => {
    const body = { name: 'Gastronomía' };
    expect((await as('post', '/api/categories', attendee).send(body)).status).toBe(403);
    expect((await as('post', '/api/categories', organizer).send(body)).status).toBe(403);
    expect((await as('post', '/api/categories', admin).send(body)).status).toBe(201);
  });

  test('solo el admin ve el dashboard de administración y el historial de cron', async () => {
    for (const url of ['/api/dashboard/admin', '/api/dashboard/admin/events', '/api/dashboard/cron-logs']) {
      expect((await as('get', url, attendee)).status).toBe(403);
      expect((await as('get', url, organizer)).status).toBe(403);
      expect((await as('get', url, admin)).status).toBe(200);
    }
  });

  test('el dashboard del organizador no está disponible para asistentes', async () => {
    expect((await as('get', '/api/dashboard/organizer', attendee)).status).toBe(403);
    expect((await as('get', '/api/dashboard/organizer', organizer)).status).toBe(200);
  });

  test('solo el admin puede ejecutar cron jobs manualmente', async () => {
    expect((await as('post', '/api/dashboard/cron-jobs/event-reminders/run', organizer)).status).toBe(403);
  });

  test('el asistente no puede generar reportes ni validar entradas', async () => {
    expect((await as('post', `/api/reports/events/${event._id}`, attendee).send({})).status).toBe(403);
    expect((await as('post', '/api/tickets/validate', attendee).send({ code: 'x'.repeat(12) })).status).toBe(403);
  });

  test('el organizador no puede reservar (solo asistentes)', async () => {
    expect((await as('post', '/api/reservations', organizer).send({ eventId: String(event._id) })).status).toBe(403);
  });
});

describe('propiedad de recursos', () => {
  test('otro organizador no puede editar, publicar, cancelar ni borrar un evento ajeno', async () => {
    expect((await as('patch', `/api/events/${event._id}`, otherOrganizer).send({ title: 'Hackeado' })).status).toBe(403);
    expect((await as('patch', `/api/events/${event._id}/publish`, otherOrganizer)).status).toBe(403);
    expect((await as('patch', `/api/events/${event._id}/cancel`, otherOrganizer).send({})).status).toBe(403);
    expect((await as('delete', `/api/events/${event._id}`, otherOrganizer)).status).toBe(403);
  });

  test('el dueño y el admin sí pueden editar el evento', async () => {
    expect((await as('patch', `/api/events/${event._id}`, organizer).send({ title: 'Título nuevo' })).status).toBe(200);
    expect((await as('patch', `/api/events/${event._id}`, admin).send({ title: 'Título admin' })).status).toBe(200);
  });

  test('un organizador ajeno no puede ver reservaciones ni generar reportes del evento', async () => {
    expect((await as('get', `/api/reservations/event/${event._id}`, otherOrganizer)).status).toBe(403);
    expect((await as('post', `/api/reports/events/${event._id}`, otherOrganizer).send({})).status).toBe(403);
    expect((await as('get', `/api/reservations/event/${event._id}`, organizer)).status).toBe(200);
  });

  test('un asistente no puede ver ni cancelar la reservación de otro', async () => {
    const owner = attendee;
    const intruder = await createUser({ role: 'attendee' });
    const created = await as('post', '/api/reservations', owner).send({ eventId: String(event._id), quantity: 1 });
    const id = created.body.data.reservation._id;
    expect((await as('get', `/api/reservations/${id}`, intruder)).status).toBe(403);
    expect((await as('patch', `/api/reservations/${id}/cancel`, intruder)).status).toBe(403);
    expect((await as('get', `/api/reservations/${id}`, owner)).status).toBe(200);
    expect((await as('get', `/api/reservations/${id}`, organizer)).status).toBe(200);
    expect((await as('get', `/api/reservations/${id}`, admin)).status).toBe(200);
  });

  test('un asistente no puede ver las entradas de otro', async () => {
    const intruder = await createUser({ role: 'attendee' });
    const created = await as('post', '/api/reservations', attendee).send({ eventId: String(event._id) });
    const ticketId = created.body.data.tickets[0]._id;
    expect((await as('get', `/api/tickets/${ticketId}`, intruder)).status).toBe(403);
    expect((await as('get', `/api/tickets/${ticketId}`, attendee)).status).toBe(200);
  });
});
