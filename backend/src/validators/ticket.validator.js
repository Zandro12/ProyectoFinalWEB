// Esquemas Zod para /api/tickets: listar "mis entradas" y validar un código QR en la puerta.
import { z } from 'zod';
import { TICKET_STATUS_VALUES } from '../utils/constants.js';

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Identificador inválido');

export const listMyTicketsSchema = z.object({
  query: z.object({
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(50).optional(),
    status: z.enum(TICKET_STATUS_VALUES).optional(),
    reservation: objectId.optional(),
  }),
});

// "code" es el ticketCode (UUID) leído del QR; eventId acota la búsqueda al evento esperado.
export const validateTicketSchema = z.object({
  body: z.object({
    code: z.string().trim().min(10, 'El código de la entrada es obligatorio').max(200),
    eventId: objectId.optional(),
  }),
});

export const ticketIdOrCodeParamSchema = z.object({
  params: z.object({ idOrCode: z.string().trim().min(10).max(100) }),
});
