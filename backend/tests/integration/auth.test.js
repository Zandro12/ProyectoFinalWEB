import { describe, test, expect, beforeAll, afterAll, beforeEach } from '@jest/globals';
import request from 'supertest';
import app from '../../src/app.js';
import { connectTestDB, clearTestDB, dropTestDB } from '../helpers/db.js';
import { createUser, PASSWORD } from '../helpers/factories.js';

beforeAll(() => connectTestDB('eventhub_test_auth'));
beforeEach(clearTestDB);
afterAll(dropTestDB);

const register = (body) => request(app).post('/api/auth/register').send(body);

describe('POST /api/auth/register', () => {
  test('registra un asistente y entrega access token + cookie httpOnly de refresh', async () => {
    const res = await register({ name: 'Ana Pérez', email: 'Ana@Correo.com', password: 'Clave1234' });
    expect(res.status).toBe(201);
    expect(res.body.data.accessToken).toEqual(expect.any(String));
    expect(res.body.data.user).toMatchObject({ email: 'ana@correo.com', role: 'attendee' });
    expect(res.body.data.user.password).toBeUndefined();
    const cookie = res.headers['set-cookie'].join(';');
    expect(cookie).toMatch(/refreshToken=/);
    expect(cookie).toMatch(/HttpOnly/i);
  });

  test('permite registrarse como organizer pero nunca como admin', async () => {
    const org = await register({ name: 'Org', email: 'org@correo.com', password: 'Clave1234', role: 'organizer' });
    expect(org.body.data.user.role).toBe('organizer');
    const admin = await register({ name: 'Mal', email: 'mal@correo.com', password: 'Clave1234', role: 'admin' });
    expect(admin.status).toBe(400);
  });

  test('email repetido -> 409', async () => {
    await register({ name: 'Ana', email: 'ana@correo.com', password: 'Clave1234' });
    const res = await register({ name: 'Ana 2', email: 'ana@correo.com', password: 'Clave1234' });
    expect(res.status).toBe(409);
  });

  test('datos inválidos -> 400 con detalle por campo', async () => {
    const res = await register({ name: 'A', email: 'malo', password: '123' });
    expect(res.status).toBe(400);
    expect(res.body.errors.map((e) => e.field)).toEqual(expect.arrayContaining(['name', 'email', 'password']));
  });
});

describe('POST /api/auth/login', () => {
  test('inicia sesión con credenciales correctas', async () => {
    const user = await createUser({ email: 'login@correo.com' });
    const res = await request(app).post('/api/auth/login').send({ email: user.email, password: PASSWORD });
    expect(res.status).toBe(200);
    expect(res.body.data.accessToken).toBeTruthy();
  });

  test('contraseña incorrecta y usuario inexistente dan 401 con el mismo mensaje', async () => {
    const user = await createUser({ email: 'login@correo.com' });
    const bad = await request(app).post('/api/auth/login').send({ email: user.email, password: 'Incorrecta1' });
    const none = await request(app).post('/api/auth/login').send({ email: 'nadie@correo.com', password: 'Incorrecta1' });
    expect(bad.status).toBe(401);
    expect(none.status).toBe(401);
    expect(bad.body.message).toBe(none.body.message);
  });

  test('una cuenta desactivada no puede iniciar sesión', async () => {
    const user = await createUser({ isActive: false });
    const res = await request(app).post('/api/auth/login').send({ email: user.email, password: PASSWORD });
    expect([401, 403]).toContain(res.status);
  });
});

describe('refresh token y sesión', () => {
  test('/refresh con la cookie entrega un nuevo access token y rota el refresh token', async () => {
    const agent = request.agent(app);
    const user = await createUser();
    const login = await agent.post('/api/auth/login').send({ email: user.email, password: PASSWORD });
    expect(login.status).toBe(200);
    const res = await agent.post('/api/auth/refresh');
    expect(res.status).toBe(200);
    expect(res.body.data.accessToken).toBeTruthy();
  });

  test('/refresh sin cookie -> 401', async () => {
    const res = await request(app).post('/api/auth/refresh');
    expect(res.status).toBe(401);
  });

  test('tras cerrar sesión el refresh token deja de funcionar', async () => {
    const agent = request.agent(app);
    const user = await createUser();
    await agent.post('/api/auth/login').send({ email: user.email, password: PASSWORD });
    const cookies = (await agent.post('/api/auth/refresh')).headers['set-cookie'];
    await agent.post('/api/auth/logout');
    const res = await request(app).post('/api/auth/refresh').set('Cookie', cookies);
    expect(res.status).toBe(401);
  });

  test('reutilizar un refresh token ya rotado es rechazado', async () => {
    const user = await createUser();
    const login = await request(app).post('/api/auth/login').send({ email: user.email, password: PASSWORD });
    const oldCookie = login.headers['set-cookie'];
    const first = await request(app).post('/api/auth/refresh').set('Cookie', oldCookie);
    expect(first.status).toBe(200);
    const replay = await request(app).post('/api/auth/refresh').set('Cookie', oldCookie);
    expect(replay.status).toBe(401);
  });
});

describe('rutas protegidas sin token', () => {
  test.each([
    ['get', '/api/auth/me'],
    ['get', '/api/reservations/mine'],
    ['get', '/api/tickets/mine'],
    ['get', '/api/dashboard/admin'],
    ['get', '/api/reports/mine'],
    ['post', '/api/events'],
  ])('%s %s -> 401', async (method, url) => {
    const res = await request(app)[method](url);
    expect(res.status).toBe(401);
  });

  test('token mal formado o falso -> 401', async () => {
    const res = await request(app).get('/api/auth/me').set('Authorization', 'Bearer token.falso.aqui');
    expect(res.status).toBe(401);
  });

  test('con token válido /me devuelve al usuario', async () => {
    const res = await register({ name: 'Ana', email: 'ana@correo.com', password: 'Clave1234' });
    const me = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${res.body.data.accessToken}`);
    expect(me.status).toBe(200);
    expect(me.body.data.user.email).toBe('ana@correo.com');
  });
});
