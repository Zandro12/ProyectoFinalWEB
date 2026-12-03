import { describe, test, expect } from '@jest/globals';
import { registerSchema, loginSchema } from '../../src/validators/auth.validator.js';
import { createEventSchema } from '../../src/validators/event.validator.js';
import { createReservationSchema } from '../../src/validators/reservation.validator.js';
import { createReviewSchema } from '../../src/validators/review.validator.js';

const id = 'a'.repeat(24);

describe('validadores Zod de autenticación', () => {
  test('registro válido normaliza el email a minúsculas', () => {
    const r = registerSchema.safeParse({ body: { name: 'Ana', email: 'ANA@Correo.COM', password: 'Clave1234' } });
    expect(r.success).toBe(true);
    expect(r.data.body.email).toBe('ana@correo.com');
  });

  test.each([
    ['contraseña corta', { name: 'Ana', email: 'a@b.com', password: 'a1' }],
    ['contraseña sin número', { name: 'Ana', email: 'a@b.com', password: 'sololetras' }],
    ['email inválido', { name: 'Ana', email: 'no-es-email', password: 'Clave1234' }],
    ['rol admin no permitido', { name: 'Ana', email: 'a@b.com', password: 'Clave1234', role: 'admin' }],
  ])('registro rechaza %s', (_, body) => {
    expect(registerSchema.safeParse({ body }).success).toBe(false);
  });

  test('login exige contraseña', () => {
    expect(loginSchema.safeParse({ body: { email: 'a@b.com', password: '' } }).success).toBe(false);
  });
});

describe('validadores de eventos y reservaciones', () => {
  const base = {
    title: 'Concierto',
    description: 'Una descripción suficientemente larga',
    category: 'Música',
    location: 'San José',
    date: new Date(Date.now() + 86400000).toISOString(),
    capacity: 50,
  };

  test('evento válido aplica precio 0 por defecto', () => {
    const r = createEventSchema.safeParse({ body: base });
    expect(r.success).toBe(true);
    expect(r.data.body.price).toBe(0);
  });

  test.each([
    ['capacidad 0', { capacity: 0 }],
    ['precio negativo', { price: -1 }],
    ['fecha inválida', { date: 'ayer' }],
    ['título corto', { title: 'ab' }],
  ])('evento rechaza %s', (_, patch) => {
    expect(createEventSchema.safeParse({ body: { ...base, ...patch } }).success).toBe(false);
  });

  test('reservación: cantidad por defecto 1 y máximo 10', () => {
    expect(createReservationSchema.safeParse({ body: { eventId: id } }).data.body.quantity).toBe(1);
    expect(createReservationSchema.safeParse({ body: { eventId: id, quantity: 11 } }).success).toBe(false);
    expect(createReservationSchema.safeParse({ body: { eventId: id, quantity: 0 } }).success).toBe(false);
    expect(createReservationSchema.safeParse({ body: { eventId: 'x', quantity: 1 } }).success).toBe(false);
  });

  test('reseña: calificación entre 1 y 5', () => {
    expect(createReviewSchema.safeParse({ body: { eventId: id, rating: 5 } }).success).toBe(true);
    expect(createReviewSchema.safeParse({ body: { eventId: id, rating: 6 } }).success).toBe(false);
    expect(createReviewSchema.safeParse({ body: { eventId: id, rating: 2.5 } }).success).toBe(false);
  });
});
