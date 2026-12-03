import { describe, test, expect, beforeAll, afterAll, beforeEach } from '@jest/globals';
import request from 'supertest';
import app from '../../src/app.js';
import { connectTestDB, clearTestDB, dropTestDB } from '../helpers/db.js';
import { createUser, createEvent, createCategory, bearer, hoursFromNow } from '../helpers/factories.js';

let organizer, category;

beforeAll(() => connectTestDB('eventhub_test_events'));
afterAll(dropTestDB);
beforeEach(async () => {
  await clearTestDB();
  organizer = await createUser({ role: 'organizer' });
  category = await createCategory();
});

const valid = () => ({
  title: 'Festival de prueba',
  description: 'Una descripción de prueba suficientemente larga',
  category: String(category._id),
  location: 'Alajuela',
  date: hoursFromNow(48).toISOString(),
  capacity: 20,
  price: 0,
  status: 'published',
});
const create = (body) => request(app).post('/api/events').set(bearer(organizer)).send(body);

describe('Zod en eventos: respuestas 400 con detalle', () => {
  test('evento válido -> 201', async () => {
    const res = await create(valid());
    expect(res.status).toBe(201);
    expect(res.body.data.event.availableSpots).toBe(20);
  });

  test.each([
    ['título corto', { title: 'ab' }, 'title'],
    ['descripción corta', { description: 'corta' }, 'description'],
    ['capacidad 0', { capacity: 0 }, 'capacity'],
    ['precio negativo', { price: -5 }, 'price'],
    ['fecha inválida', { date: 'mañana' }, 'date'],
    ['estado no permitido', { status: 'cancelled' }, 'status'],
    ['modalidad desconocida', { modality: 'holograma' }, 'modality'],
  ])('%s', async (_, patch, field) => {
    const res = await create({ ...valid(), ...patch });
    expect(res.status).toBe(400);
    expect(res.body.errors.map((e) => e.field)).toContain(field);
  });

  test('fecha pasada -> 400 y categoría inexistente -> 400', async () => {
    expect((await create({ ...valid(), date: hoursFromNow(-3).toISOString() })).status).toBe(400);
    expect((await create({ ...valid(), category: 'd'.repeat(24) })).status).toBe(400);
  });

  test('id inválido en parámetros y actualización vacía -> 400', async () => {
    const event = await createEvent({ organizer });
    expect((await request(app).patch('/api/events/no-es-id').set(bearer(organizer)).send({ title: 'Nuevo' })).status).toBe(400);
    expect((await request(app).patch(`/api/events/${event._id}`).set(bearer(organizer)).send({})).status).toBe(400);
  });

  test('JSON malformado -> 400', async () => {
    const res = await request(app)
      .post('/api/events')
      .set(bearer(organizer))
      .set('Content-Type', 'application/json')
      .send('{"title": ');
    expect(res.status).toBe(400);
  });

  test('consulta con filtros inválidos -> 400', async () => {
    expect((await request(app).get('/api/events?limit=1000')).status).toBe(400);
    expect((await request(app).get('/api/events?sortBy=password')).status).toBe(400);
  });
});

describe('listado público', () => {
  test('solo muestra eventos publicados y pagina', async () => {
    await createEvent({ organizer });
    await createEvent({ organizer });
    await createEvent({ organizer, status: 'draft' });
    const res = await request(app).get('/api/events?limit=1');
    expect(res.status).toBe(200);
    expect(res.body.data.items).toHaveLength(1);
    expect(res.body.data.pagination.total).toBe(2);
  });

  test('un borrador no es visible para el público (404)', async () => {
    const draft = await createEvent({ organizer, status: 'draft' });
    expect((await request(app).get(`/api/events/${draft._id}`)).status).toBe(404);
    expect((await request(app).get(`/api/events/${draft._id}`).set(bearer(organizer))).status).toBe(200);
  });

  test('ruta inexistente -> 404 con formato estándar y /health responde', async () => {
    const res = await request(app).get('/api/no-existe');
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect((await request(app).get('/api/health')).body.db).toBe('connected');
  });
});
