// Esquemas Zod para /api/reservations: crear una reserva y listar las propias
// o las de un evento (vista del organizador).
import { z } from 'zod';
import { MAX_SPOTS_PER_RESERVATION, RESERVATION_STATUS_VALUES } from '../utils/constants.js';

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Identificador inválido');

const paginationQuery = {
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(50).optional(),
  status: z.enum(RESERVATION_STATUS_VALUES).optional(),
};

export const createReservationSchema = z.object({
  body: z.object({
    eventId: objectId,
    quantity: z.coerce
      .number()
      .int('La cantidad debe ser un número entero')
      .min(1, 'Debes reservar al menos 1 espacio')
      .max(MAX_SPOTS_PER_RESERVATION, `Máximo ${MAX_SPOTS_PER_RESERVATION} espacios por reservación`)
      .default(1),
  }),
});

export const listMyReservationsSchema = z.object({
  query: z.object(paginationQuery),
});

export const listEventReservationsSchema = z.object({
  params: z.object({ eventId: objectId }),
  query: z.object(paginationQuery),
});

export const reservationIdParamSchema = z.object({
  params: z.object({ id: objectId }),
});
