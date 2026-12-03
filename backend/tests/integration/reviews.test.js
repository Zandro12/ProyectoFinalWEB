import { describe, test, expect, beforeAll, afterAll, beforeEach } from '@jest/globals';
import request from 'supertest';
import app from '../../src/app.js';
import { Event } from '../../src/models/Event.js';
import { connectTestDB, clearTestDB, dropTestDB } from '../helpers/db.js';
import { createUser, createEvent, bearer } from '../helpers/factories.js';

let organizer, admin, attendee, event;

beforeAll(() => connectTestDB('eventhub_test_reviews'));
afterAll(dropTestDB);
beforeEach(async () => {
  await clearTestDB();
  organizer = await createUser({ role: 'organizer' });
  admin = await createUser({ role: 'admin' });
  attendee = await createUser();
  event = await createEvent({ organizer, capacity: 30 });
});

const reserve = (user) =>
  request(app).post('/api/reservations').set(bearer(user)).send({ eventId: String(event._id) });
const review = (user, body) => request(app).post('/api/reviews').set(bearer(user)).send({ eventId: String(event._id), ...body });
const rating = async () => (({ averageRating, ratingsCount }) => ({ averageRating, ratingsCount }))(await Event.findById(event._id));

describe('reseñas', () => {
  test('exige una reservación confirmada (403)', async () => {
    expect((await review(attendee, { rating: 5 })).status).toBe(403);
  });

  test('crea una reseña y recalcula el promedio del evento', async () => {
    await reserve(attendee);
    const res = await review(attendee, { rating: 4, comment: 'Muy bueno' });
    expect(res.status).toBe(201);
    expect(await rating()).toEqual({ averageRating: 4, ratingsCount: 1 });
  });

  test('una sola reseña por usuario y evento (409); se edita en su lugar', async () => {
    await reserve(attendee);
    const created = await review(attendee, { rating: 4 });
    expect((await review(attendee, { rating: 5 })).status).toBe(409);
    const id = created.body.data.review._id;
    const edit = await request(app).patch(`/api/reviews/${id}`).set(bearer(attendee)).send({ rating: 2 });
    expect(edit.status).toBe(200);
    expect(await rating()).toEqual({ averageRating: 2, ratingsCount: 1 });
  });

  test('el promedio es correcto con varios usuarios', async () => {
    const users = await Promise.all([createUser(), createUser(), createUser()]);
    for (const [i, u] of users.entries()) {
      await reserve(u);
      await review(u, { rating: [5, 4, 3][i] });
    }
    expect(await rating()).toEqual({ averageRating: 4, ratingsCount: 3 });
  });

  test('12 reseñas simultáneas dejan un promedio exacto', async () => {
    const users = await Promise.all(Array.from({ length: 12 }, () => createUser()));
    await Promise.all(users.map(reserve));
    const ratings = users.map((_, i) => (i % 5) + 1);
    const results = await Promise.all(users.map((u, i) => review(u, { rating: ratings[i] })));
    expect(results.every((r) => r.status === 201)).toBe(true);
    const expected = Math.round((ratings.reduce((a, b) => a + b, 0) / ratings.length) * 10) / 10;
    const got = await rating();
    expect(got.ratingsCount).toBe(12);
    expect(got.averageRating).toBeCloseTo(expected, 1);
  });

  test('Zod: calificación fuera de rango o comentario muy largo -> 400', async () => {
    await reserve(attendee);
    expect((await review(attendee, { rating: 6 })).status).toBe(400);
    expect((await review(attendee, { rating: 0 })).status).toBe(400);
    expect((await review(attendee, { rating: 3, comment: 'x'.repeat(1001) })).status).toBe(400);
  });

  test('solo el autor edita; autor o admin eliminan; el promedio se recalcula', async () => {
    await reserve(attendee);
    const id = (await review(attendee, { rating: 5 })).body.data.review._id;
    const intruder = await createUser();
    expect((await request(app).patch(`/api/reviews/${id}`).set(bearer(intruder)).send({ rating: 1 })).status).toBe(403);
    expect((await request(app).delete(`/api/reviews/${id}`).set(bearer(intruder))).status).toBe(403);
    expect((await request(app).delete(`/api/reviews/${id}`).set(bearer(attendee))).status).toBe(200);
    expect(await rating()).toEqual({ averageRating: 0, ratingsCount: 0 });
  });

  test('moderación: solo admin; una reseña oculta deja de contar y de listarse', async () => {
    await reserve(attendee);
    const id = (await review(attendee, { rating: 1, comment: 'Ofensivo' })).body.data.review._id;
    const body = { isHidden: true, reason: 'Lenguaje inapropiado' };
    expect((await request(app).patch(`/api/reviews/${id}/moderation`).set(bearer(organizer)).send(body)).status).toBe(403);
    expect((await request(app).patch(`/api/reviews/${id}/moderation`).set(bearer(admin)).send(body)).status).toBe(200);
    expect(await rating()).toEqual({ averageRating: 0, ratingsCount: 0 });
    const list = await request(app).get(`/api/reviews/event/${event._id}`);
    expect(list.status).toBe(200);
    expect(list.body.data.items).toHaveLength(0);
  });
});
