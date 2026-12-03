import { describe, test, expect } from '@jest/globals';
import { slugify, escapeRegex, parsePagination, buildPaginatedResponse } from '../../src/utils/pagination.js';
import { buildTicketPayload, parseTicketPayload } from '../../src/utils/ticketToken.js';
import { AppError } from '../../src/utils/AppError.js';
import { templates } from '../../src/utils/emailTemplates.js';

describe('pagination', () => {
  test('slugify quita tildes y símbolos', () => {
    expect(slugify('  Tecnología & Innovación ¡2026! ')).toBe('tecnologia-innovacion-2026');
  });

  test('escapeRegex neutraliza caracteres especiales', () => {
    expect(escapeRegex('a.b*c(d)')).toBe('a\\.b\\*c\\(d\\)');
  });

  test('parsePagination aplica límites seguros', () => {
    expect(parsePagination({ page: '0', limit: '9999' }, { maxLimit: 50 })).toEqual({ page: 1, limit: 50, skip: 0 });
    expect(parsePagination({ page: '3', limit: '10' })).toEqual({ page: 3, limit: 10, skip: 20 });
  });

  test('buildPaginatedResponse calcula páginas', () => {
    const res = buildPaginatedResponse({ items: [], total: 25, page: 2, limit: 10 });
    expect(res.pagination).toMatchObject({ totalPages: 3, hasNextPage: true, hasPrevPage: true });
  });
});

describe('ticketToken (QR firmado)', () => {
  const code = '123e4567-e89b-42d3-a456-426614174000';

  test('un payload firmado se interpreta correctamente', () => {
    const payload = buildTicketPayload(code);
    expect(payload.startsWith('EH1.')).toBe(true);
    expect(parseTicketPayload(payload)).toEqual({ ticketCode: code, signed: true });
  });

  test('una firma alterada se rechaza', () => {
    const payload = buildTicketPayload(code);
    expect(parseTicketPayload(`${payload.slice(0, -2)}xx`)).toBeNull();
  });

  test('cambiar el código invalida la firma', () => {
    const other = '223e4567-e89b-42d3-a456-426614174000';
    const forged = buildTicketPayload(code).replace(code, other);
    expect(parseTicketPayload(forged)).toBeNull();
  });

  test('basura no es un código válido', () => {
    expect(parseTicketPayload('hola')).toBeNull();
  });
});

describe('AppError', () => {
  test('los atajos fijan el código HTTP', () => {
    expect(AppError.badRequest().statusCode).toBe(400);
    expect(AppError.unauthorized().statusCode).toBe(401);
    expect(AppError.forbidden().statusCode).toBe(403);
    expect(AppError.notFound().statusCode).toBe(404);
    expect(AppError.conflict().statusCode).toBe(409);
  });
});

describe('emailTemplates', () => {
  test('escapa HTML en los datos del usuario', () => {
    const { html } = templates.reservationConfirmed({
      name: '<script>alert(1)</script>',
      event: { title: 'Evento <b>x</b>', date: new Date(), location: 'Lugar' },
      reservation: { code: 'RES-1', quantity: 1, totalPrice: 0, currency: 'CRC' },
      tickets: [],
      url: 'http://localhost/x',
    });
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
  });
});
