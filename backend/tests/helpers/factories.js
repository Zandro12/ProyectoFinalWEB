import request from 'supertest';
import { User } from '../../src/models/User.js';
import { Category } from '../../src/models/Category.js';
import { Event } from '../../src/models/Event.js';
import { signAccessToken } from '../../src/utils/tokens.js';
import { ROLES } from '../../src/utils/constants.js';

export const PASSWORD = 'ClaveSegura123';

let counter = 0;
const next = () => ++counter;

export const hoursFromNow = (h) => new Date(Date.now() + h * 3600 * 1000);

export async function createUser({ role = ROLES.ATTENDEE, name, email, ...rest } = {}) {
  const n = next();
  return User.create({
    name: name || `Usuario ${n}`,
    email: email || `usuario${n}@correo.com`,
    password: PASSWORD,
    role,
    isEmailVerified: true,
    ...rest,
  });
}

export async function createCategory(name) {
  const n = next();
  return Category.create({ name: name || `Categoria ${n}` });
}

export async function createEvent({ organizer, category, ...rest } = {}) {
  const n = next();
  const cat = category || (await createCategory());
  return Event.create({
    title: `Evento de prueba ${n}`,
    description: 'Descripción de un evento de prueba con texto suficiente',
    category: cat._id || cat,
    location: 'San José, Costa Rica',
    date: hoursFromNow(72),
    capacity: 10,
    price: 5000,
    status: 'published',
    organizer: organizer._id || organizer,
    ...rest,
  });
}

// Cabecera Authorization lista para Supertest.
export const bearer = (user) => ({ Authorization: `Bearer ${signAccessToken(user)}` });

export const api = (app) => request(app);
