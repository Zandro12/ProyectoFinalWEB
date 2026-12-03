import { describe, test, expect, beforeAll, afterAll, beforeEach } from '@jest/globals';
import request from 'supertest';
import app from '../../src/app.js';
import { Event } from '../../src/models/Event.js';
import { Reservation } from '../../src/models/Reservation.js';
import { Ticket } from '../../src/models/Ticket.js';
import { connectTestDB, clearTestDB, dropTestDB } from '../helpers/db.js';
import { createUser, createEvent, bearer } from '../helpers/factories.js';

beforeAll(() => connectTestDB('eventhub_test_concurrency'));
afterAll(dropTestDB);
beforeEach(clearTestDB);

const reserve = (user, eventId, quantity = 1) =>
  request(app).post('/api/reservations').set(bearer(user)).send({ eventId: String(eventId), quantity });

describe('concurrencia: sin sobreventa', () => {
  test('20 usuarios compiten por el último cupo: exactamente 1 obtiene 201 y availableSpots queda en 0', async () => {
    const organizer = await createUser({ role: 'organizer' });
    const event = await createEvent({ organizer, capacity: 1 });
    const users = await Promise.all(Array.from({ length: 20 }, () => createUser()));

    const results = await Promise.all(users.map((u) => reserve(u, event._id)));
    const statuses = results.map((r) => r.status);

    expect(statuses.filter((s) => s === 201)).toHaveLength(1);
    expect(statuses.filter((s) => [400, 409].includes(s))).toHaveLength(19);
    expect((await Event.findById(event._id)).availableSpots).toBe(0);
    expect(await Reservation.countDocuments({ event: event._id, status: 'confirmed' })).toBe(1);
    expect(await Ticket.countDocuments({ event: event._id })).toBe(1);
  });

  test('30 usuarios piden 2 espacios con capacidad 10: se confirman exactamente 5', async () => {
    const organizer = await createUser({ role: 'organizer' });
    const event = await createEvent({ organizer, capacity: 10 });
    const users = await Promise.all(Array.from({ length: 30 }, () => createUser()));

    const results = await Promise.all(users.map((u) => reserve(u, event._id, 2)));

    expect(results.filter((r) => r.status === 201)).toHaveLength(5);
    expect(results.filter((r) => r.status === 409)).toHaveLength(25);
    expect((await Event.findById(event._id)).availableSpots).toBe(0);
    expect(await Ticket.countDocuments({ event: event._id, status: 'valid' })).toBe(10);
  });

  test('el mismo usuario con 10 peticiones simultáneas obtiene una sola reservación', async () => {
    const organizer = await createUser({ role: 'organizer' });
    const event = await createEvent({ organizer, capacity: 20 });
    const user = await createUser();

    const results = await Promise.all(Array.from({ length: 10 }, () => reserve(user, event._id, 2)));

    expect(results.filter((r) => r.status === 201)).toHaveLength(1);
    expect(results.filter((r) => r.status === 409)).toHaveLength(9);
    // Las peticiones perdedoras devuelven sus espacios: solo quedan descontados los de la ganadora.
    expect((await Event.findById(event._id)).availableSpots).toBe(18);
    expect(await Reservation.countDocuments({ event: event._id, status: 'confirmed' })).toBe(1);
  });

  test('reservas y cancelaciones simultáneas mantienen consistente el inventario', async () => {
    const organizer = await createUser({ role: 'organizer' });
    const event = await createEvent({ organizer, capacity: 6 });
    const users = await Promise.all(Array.from({ length: 6 }, () => createUser()));
    const created = await Promise.all(users.map((u) => reserve(u, event._id)));
    expect(created.every((r) => r.status === 201)).toBe(true);
    expect((await Event.findById(event._id)).availableSpots).toBe(0);

    // 3 cancelan mientras 3 usuarios nuevos intentan reservar.
    const newcomers = await Promise.all(Array.from({ length: 3 }, () => createUser()));
    await Promise.all([
      ...users.slice(0, 3).map((u, i) =>
        request(app).patch(`/api/reservations/${created[i].body.data.reservation._id}/cancel`).set(bearer(u))
      ),
      ...newcomers.map((u) => reserve(u, event._id)),
    ]);

    const confirmed = await Reservation.aggregate([
      { $match: { event: event._id, status: 'confirmed' } },
      { $group: { _id: null, spots: { $sum: '$quantity' } } },
    ]);
    const fresh = await Event.findById(event._id);
    expect(fresh.availableSpots).toBe(6 - (confirmed[0]?.spots || 0));
    expect(fresh.availableSpots).toBeGreaterThanOrEqual(0);
  });
});
