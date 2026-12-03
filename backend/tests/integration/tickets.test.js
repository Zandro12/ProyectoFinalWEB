import { describe, test, expect, beforeAll, afterAll, beforeEach } from '@jest/globals';
import request from 'supertest';
import app from '../../src/app.js';
import { connectTestDB, clearTestDB, dropTestDB } from '../helpers/db.js';
import { createUser, createEvent, bearer } from '../helpers/factories.js';

let organizer, attendee, event, tickets, reservationId;

beforeAll(() => connectTestDB('eventhub_test_tickets'));
afterAll(dropTestDB);
beforeEach(async () => {
  await clearTestDB();
  organizer = await createUser({ role: 'organizer' });
  attendee = await createUser();
  event = await createEvent({ organizer });
  const res = await request(app)
    .post('/api/reservations')
    .set(bearer(attendee))
    .send({ eventId: String(event._id), quantity: 2 });
  tickets = res.body.data.tickets;
  reservationId = res.body.data.reservation._id;
});

const validate = (user, body) => request(app).post('/api/tickets/validate').set(bearer(user)).send(body);

describe('entradas con QR', () => {
  test('cada entrada tiene código, QR y payload firmado', () => {
    expect(tickets).toHaveLength(2);
    expect(tickets[0].payload).toMatch(/^EH1\./);
    expect(new Set(tickets.map((t) => t.ticketCode)).size).toBe(2);
  });

  test('el organizador valida el QR y el ingreso queda registrado', async () => {
    const res = await validate(organizer, { code: tickets[0].payload, eventId: String(event._id) });
    expect(res.status).toBe(200);
    expect(res.body.data.ticket.status).toBe('used');
  });

  test('una entrada solo puede usarse una vez (409)', async () => {
    await validate(organizer, { code: tickets[0].payload });
    const again = await validate(organizer, { code: tickets[0].payload });
    expect(again.status).toBe(409);
  });

  test('10 validaciones simultáneas de la misma entrada: solo una entra', async () => {
    const results = await Promise.all(Array.from({ length: 10 }, () => validate(organizer, { code: tickets[1].payload })));
    expect(results.filter((r) => r.status === 200)).toHaveLength(1);
    expect(results.filter((r) => r.status === 409)).toHaveLength(9);
  });

  test('un QR alterado es rechazado (400) y un código inexistente da 404', async () => {
    const forged = `${tickets[0].payload.slice(0, -3)}abc`;
    expect((await validate(organizer, { code: forged })).status).toBe(400);
    expect((await validate(organizer, { code: '00000000-0000-4000-8000-000000000000' })).status).toBe(404);
  });

  test('otro organizador no puede validar entradas de un evento ajeno (403)', async () => {
    const other = await createUser({ role: 'organizer' });
    expect((await validate(other, { code: tickets[0].payload })).status).toBe(403);
  });

  test('una entrada de otro evento es rechazada si se indica eventId', async () => {
    const other = await createEvent({ organizer });
    expect((await validate(organizer, { code: tickets[0].payload, eventId: String(other._id) })).status).toBe(400);
  });

  test('al cancelar la reservación las entradas ya no son válidas', async () => {
    await request(app).patch(`/api/reservations/${reservationId}/cancel`).set(bearer(attendee));
    expect((await validate(organizer, { code: tickets[0].payload })).status).toBe(409);
  });

  test('no se puede cancelar una reservación con entradas ya usadas', async () => {
    await validate(organizer, { code: tickets[0].payload });
    const res = await request(app).patch(`/api/reservations/${reservationId}/cancel`).set(bearer(attendee));
    expect(res.status).toBe(409);
  });

  test('Zod: código vacío -> 400', async () => {
    expect((await validate(organizer, { code: '' })).status).toBe(400);
  });

  test('/mine lista solo mis entradas', async () => {
    const res = await request(app).get('/api/tickets/mine').set(bearer(attendee));
    expect(res.body.data.items).toHaveLength(2);
    const other = await createUser();
    expect((await request(app).get('/api/tickets/mine').set(bearer(other))).body.data.items).toHaveLength(0);
  });
});
