import { describe, test, expect, beforeAll, afterAll, beforeEach } from '@jest/globals';
import request from 'supertest';
import app from '../../src/app.js';
import { Event } from '../../src/models/Event.js';
import { Reservation } from '../../src/models/Reservation.js';
import { Ticket } from '../../src/models/Ticket.js';
import { connectTestDB, clearTestDB, dropTestDB } from '../helpers/db.js';
import { createUser, createEvent, bearer, hoursFromNow } from '../helpers/factories.js';

let organizer, attendee, event;

beforeAll(() => connectTestDB('eventhub_test_reservations'));
afterAll(dropTestDB);
beforeEach(async () => {
  await clearTestDB();
  organizer = await createUser({ role: 'organizer' });
  attendee = await createUser();
  event = await createEvent({ organizer, capacity: 5, price: 2500 });
});

const reserve = (user, body) => request(app).post('/api/reservations').set(bearer(user)).send(body);
const spots = async (id = event._id) => (await Event.findById(id)).availableSpots;

describe('crear reservaciones', () => {
  test('reserva, descuenta cupos y emite una entrada por espacio', async () => {
    const res = await reserve(attendee, { eventId: String(event._id), quantity: 3 });
    expect(res.status).toBe(201);
    const { reservation, tickets } = res.body.data;
    expect(reservation).toMatchObject({ quantity: 3, status: 'confirmed', unitPrice: 2500, totalPrice: 7500 });
    expect(reservation.code).toMatch(/^RES-/);
    expect(tickets).toHaveLength(3);
    expect(tickets[0].qrDataUrl).toMatch(/^data:image\/png;base64,/);
    expect(await spots()).toBe(2);
  });

  test('la cantidad por defecto es 1', async () => {
    const res = await reserve(attendee, { eventId: String(event._id) });
    expect(res.body.data.reservation.quantity).toBe(1);
  });

  test('no permite una segunda reservación activa para el mismo evento (409)', async () => {
    await reserve(attendee, { eventId: String(event._id) });
    const res = await reserve(attendee, { eventId: String(event._id) });
    expect(res.status).toBe(409);
    expect(await spots()).toBe(4);
  });

  test('pide más espacios de los disponibles (409) sin modificar el cupo', async () => {
    const res = await reserve(attendee, { eventId: String(event._id), quantity: 6 });
    expect(res.status).toBe(409);
    expect(await spots()).toBe(5);
  });

  test('evento inexistente -> 404; borrador, cancelado o pasado -> 400', async () => {
    expect((await reserve(attendee, { eventId: 'b'.repeat(24) })).status).toBe(404);
    const draft = await createEvent({ organizer, status: 'draft' });
    expect((await reserve(attendee, { eventId: String(draft._id) })).status).toBe(400);
    const cancelled = await createEvent({ organizer, status: 'cancelled' });
    expect((await reserve(attendee, { eventId: String(cancelled._id) })).status).toBe(400);
    const past = await createEvent({ organizer, date: hoursFromNow(-5) });
    expect((await reserve(attendee, { eventId: String(past._id) })).status).toBe(400);
  });

  test.each([
    ['cantidad 0', { quantity: 0 }],
    ['cantidad 11', { quantity: 11 }],
    ['cantidad decimal', { quantity: 1.5 }],
    ['cantidad texto', { quantity: 'muchas' }],
    ['eventId inválido', { eventId: 'abc' }],
  ])('Zod: %s -> 400', async (_, patch) => {
    const res = await reserve(attendee, { eventId: String(event._id), quantity: 1, ...patch });
    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Datos inválidos');
  });
});

describe('cancelar reservaciones', () => {
  test('cancela, devuelve los cupos e invalida las entradas', async () => {
    const created = await reserve(attendee, { eventId: String(event._id), quantity: 2 });
    const id = created.body.data.reservation._id;
    expect(await spots()).toBe(3);

    const res = await request(app).patch(`/api/reservations/${id}/cancel`).set(bearer(attendee));
    expect(res.status).toBe(200);
    expect(res.body.data.reservation.status).toBe('cancelled');
    expect(await spots()).toBe(5);
    const tickets = await Ticket.find({ reservation: id });
    expect(tickets.every((t) => t.status === 'cancelled')).toBe(true);
  });

  test('cancelar dos veces -> 409 y los cupos no se devuelven dos veces', async () => {
    const created = await reserve(attendee, { eventId: String(event._id), quantity: 2 });
    const id = created.body.data.reservation._id;
    await request(app).patch(`/api/reservations/${id}/cancel`).set(bearer(attendee));
    const again = await request(app).patch(`/api/reservations/${id}/cancel`).set(bearer(attendee));
    expect(again.status).toBe(409);
    expect(await spots()).toBe(5);
  });

  test('dos cancelaciones simultáneas devuelven los cupos una sola vez', async () => {
    const created = await reserve(attendee, { eventId: String(event._id), quantity: 3 });
    const id = created.body.data.reservation._id;
    const results = await Promise.all(
      Array.from({ length: 6 }, () => request(app).patch(`/api/reservations/${id}/cancel`).set(bearer(attendee)))
    );
    expect(results.filter((r) => r.status === 200)).toHaveLength(1);
    expect(await spots()).toBe(5);
  });

  test('tras cancelar se puede volver a reservar el mismo evento', async () => {
    const created = await reserve(attendee, { eventId: String(event._id) });
    await request(app).patch(`/api/reservations/${created.body.data.reservation._id}/cancel`).set(bearer(attendee));
    expect((await reserve(attendee, { eventId: String(event._id) })).status).toBe(201);
  });

  test('no se puede cancelar si el evento ya inició', async () => {
    const created = await reserve(attendee, { eventId: String(event._id) });
    await Event.updateOne({ _id: event._id }, { date: hoursFromNow(-1) });
    const res = await request(app)
      .patch(`/api/reservations/${created.body.data.reservation._id}/cancel`)
      .set(bearer(attendee));
    expect(res.status).toBe(400);
  });

  test('cancelar un evento cancela reservaciones y entradas', async () => {
    await reserve(attendee, { eventId: String(event._id), quantity: 2 });
    const res = await request(app)
      .patch(`/api/events/${event._id}/cancel`)
      .set(bearer(organizer))
      .send({ reason: 'Clima' });
    expect(res.status).toBe(200);
    expect((await Ticket.find({ event: event._id })).every((t) => t.status === 'cancelled')).toBe(true);
    const reservation = await Reservation.findOne({ event: event._id });
    expect(['cancelled']).toContain(reservation.status);
  });
});

describe('listados', () => {
  test('/mine devuelve solo mis reservaciones, paginadas', async () => {
    const other = await createUser();
    const event2 = await createEvent({ organizer });
    await reserve(attendee, { eventId: String(event._id) });
    await reserve(attendee, { eventId: String(event2._id) });
    await reserve(other, { eventId: String(event._id) });
    const res = await request(app).get('/api/reservations/mine?limit=1').set(bearer(attendee));
    expect(res.status).toBe(200);
    expect(res.body.data.items).toHaveLength(1);
    expect(res.body.data.pagination.total).toBe(2);
  });

  test('el organizador ve las reservaciones de su evento', async () => {
    await reserve(attendee, { eventId: String(event._id) });
    const res = await request(app).get(`/api/reservations/event/${event._id}`).set(bearer(organizer));
    expect(res.status).toBe(200);
    expect(res.body.data.pagination.total).toBe(1);
  });
});
