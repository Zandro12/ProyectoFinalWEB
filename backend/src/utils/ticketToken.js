/**
 * Firma y verificación del contenido de los códigos QR de las entradas
 * (tickets), usando HMAC-SHA256 para que un QR no se pueda falsificar
 * sin conocer el secreto del servidor (env.tickets.secret).
 */
import crypto from 'node:crypto';
import { env } from '../config/env.js';

// Prefijo + versión del formato, para poder evolucionar el contenido del QR sin romper entradas viejas.
const PREFIX = 'EH1';

/** Genera la firma HMAC-SHA256 (truncada) del código de la entrada. */
function sign(ticketCode) {
  return crypto
    .createHmac('sha256', env.tickets.secret)
    .update(ticketCode)
    .digest('base64url')
    .slice(0, 22); // 132 bits: suficiente para impedir falsificaciones y mantiene el QR liviano
}

/**
 * Contenido firmado que se codifica en el QR: "EH1.<ticketCode>.<firma>".
 */
export function buildTicketPayload(ticketCode) {
  return `${PREFIX}.${ticketCode}.${sign(ticketCode)}`;
}

/**
 * Interpreta el texto leído del QR (o digitado a mano en la puerta).
 * - Con formato firmado: verifica la firma en tiempo constante y devuelve el ticketCode.
 * - Con solo el código UUID: lo acepta para el ingreso manual (el acceso sigue exigiendo organizador/admin).
 * Devuelve { ticketCode, signed } o null si el formato o la firma son inválidos.
 */
export function parseTicketPayload(raw = '') {
  const text = String(raw).trim();
  const parts = text.split('.');

  if (parts.length === 3 && parts[0] === PREFIX) {
    const [, ticketCode, signature] = parts;
    const expected = Buffer.from(sign(ticketCode));
    const received = Buffer.from(signature);
    if (expected.length !== received.length || !crypto.timingSafeEqual(expected, received)) return null;
    return { ticketCode, signed: true };
  }

  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (uuid.test(text)) return { ticketCode: text.toLowerCase(), signed: false };
  return null;
}
