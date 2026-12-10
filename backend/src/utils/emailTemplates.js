// Plantillas HTML de correo. Estilos en línea para compatibilidad con clientes de email.
// Usadas por mail.service.js, que las envía a través de la API de Resend.

/** Escapa caracteres HTML peligrosos antes de insertar texto dinámico en las plantillas (evita inyección HTML). */
const escape = (s = '') =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/** Envoltorio HTML común (cabecera, tarjeta blanca, pie) que todas las plantillas de correo comparten. */
export function layout(title, content) {
  return `<!DOCTYPE html>
<html lang="es"><body style="margin:0;background:#f4f4f7;font-family:Arial,Helvetica,sans-serif;color:#1f2937">
  <table width="100%" cellpadding="0" cellspacing="0" style="padding:24px 0"><tr><td align="center">
    <table width="560" cellpadding="0" cellspacing="0" style="background:#fff;border-radius:12px;overflow:hidden">
      <tr><td style="background:#4f46e5;padding:20px 28px;color:#fff;font-size:22px;font-weight:bold">EventHub</td></tr>
      <tr><td style="padding:28px">
        <h1 style="font-size:20px;margin:0 0 16px">${escape(title)}</h1>
        ${content}
      </td></tr>
      <tr><td style="padding:16px 28px;background:#f9fafb;color:#6b7280;font-size:12px">
        Recibiste este correo porque tienes una cuenta en EventHub.
      </td></tr>
    </table>
  </td></tr></table>
</body></html>`;
}

/** Botón de llamado a la acción con enlace de respaldo en texto plano, por si el botón no se renderiza. */
export function button(url, label) {
  return `<p style="margin:24px 0"><a href="${escape(url)}" style="background:#4f46e5;color:#fff;padding:12px 22px;border-radius:8px;text-decoration:none;font-weight:bold">${escape(label)}</a></p>
<p style="font-size:12px;color:#6b7280">Si el botón no funciona, copia este enlace:<br>${escape(url)}</p>`;
}


// ---------- Utilidades para los correos de reservaciones ----------

const TIMEZONE = 'America/Costa_Rica';

const dateFormatter = new Intl.DateTimeFormat('es-CR', {
  dateStyle: 'full',
  timeStyle: 'short',
  timeZone: TIMEZONE,
});

/** Formatea una fecha en español de Costa Rica (ej. "lunes 1 de enero de 2026, 7:00 p.m."). */
export function formatDateTime(value) {
  if (!value) return 'Por confirmar';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Por confirmar' : dateFormatter.format(date);
}

/** Formatea un monto como moneda local (ej. "₡15 000"); si la moneda no es válida, cae a "monto CRC". */
export function formatMoney(amount = 0, currency = 'CRC') {
  try {
    return new Intl.NumberFormat('es-CR', { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount);
  } catch {
    return `${amount} ${currency}`;
  }
}

const MODALITY_LABELS = { presencial: 'Presencial', virtual: 'Virtual', hibrido: 'Híbrido' };

// Tarjeta con los datos principales del evento (se reutiliza en varios correos).
function eventCard(event = {}) {
  const rows = [
    ['Evento', event.title],
    ['Fecha y hora', formatDateTime(event.date)],
    ['Ubicación', event.location || 'Por confirmar'],
    ['Modalidad', MODALITY_LABELS[event.modality] || event.modality],
  ].filter(([, value]) => value);

  return `<table width="100%" cellpadding="0" cellspacing="0" style="background:#f9fafb;border-radius:8px;margin:16px 0">
    ${rows
      .map(
        ([label, value]) =>
          `<tr><td style="padding:8px 14px;color:#6b7280;font-size:13px;width:120px">${escape(label)}</td><td style="padding:8px 14px;font-size:14px;font-weight:bold">${escape(value)}</td></tr>`
      )
      .join('')}
  </table>`;
}

/** Resumen corto de la reservación (código, cantidad de espacios y total pagado). */
function reservationSummary(reservation = {}) {
  return `<p style="margin:0 0 4px;font-size:14px">Código de reservación: <strong>${escape(reservation.code)}</strong></p>
  <p style="margin:0 0 4px;font-size:14px">Espacios reservados: <strong>${escape(reservation.quantity)}</strong></p>
  <p style="margin:0 0 4px;font-size:14px">Total: <strong>${escape(formatMoney(reservation.totalPrice, reservation.currency))}</strong></p>`;
}

/** Tabla con el código de cada entrada emitida (el QR en sí se descarga desde la app, aquí solo se lista el código). */
function ticketList(tickets = []) {
  if (!tickets.length) return '';
  return `<h2 style="font-size:16px;margin:24px 0 8px">Tus entradas digitales</h2>
  <p style="font-size:13px;color:#6b7280;margin:0 0 8px">Presenta el código QR de cada entrada en la puerta. Cada entrada se puede usar una sola vez.</p>
  <table width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #e5e7eb;border-radius:8px">
    ${tickets
      .map(
        (t) =>
          `<tr><td style="padding:8px 14px;font-size:13px;border-bottom:1px solid #e5e7eb">Entrada ${escape(t.seat)}</td><td style="padding:8px 14px;font-size:12px;font-family:monospace;border-bottom:1px solid #e5e7eb">${escape(t.ticketCode)}</td></tr>`
      )
      .join('')}
  </table>`;
}

// Una función por cada tipo de correo que envía el sistema; cada una arma el
// asunto y el HTML final combinando layout(), eventCard(), etc.
export const templates = {
  verifyEmail: ({ name, url }) => ({
    subject: 'Verifica tu correo en EventHub',
    html: layout(
      `¡Hola ${name}!`,
      `<p>Gracias por registrarte. Confirma tu correo para activar todas las funciones.</p>
       ${button(url, 'Verificar correo')}
       <p style="font-size:13px">El enlace vence en 24 horas.</p>`
    ),
  }),

  resetPassword: ({ name, url }) => ({
    subject: 'Restablece tu contraseña de EventHub',
    html: layout(
      `Hola ${name}`,
      `<p>Recibimos una solicitud para restablecer tu contraseña.</p>
       ${button(url, 'Restablecer contraseña')}
       <p style="font-size:13px">El enlace vence en 1 hora y solo puede usarse una vez. Si no lo solicitaste, ignora este correo.</p>`
    ),
  }),

  passwordChanged: ({ name }) => ({
    subject: 'Tu contraseña fue cambiada',
    html: layout(
      `Hola ${name}`,
      `<p>Tu contraseña de EventHub se cambió correctamente y se cerraron todas tus sesiones.</p>
       <p>Si no fuiste tú, contacta al administrador de inmediato.</p>`
    ),
  }),
  reservationConfirmed: ({ name, event, reservation, tickets, url }) => ({
    subject: `Reservación confirmada: ${event.title}`,
    html: layout(
      `¡Reservación confirmada, ${name}!`,
      `<p>Tu lugar en el evento está asegurado. Estos son los detalles:</p>
       ${eventCard(event)}
       ${reservationSummary(reservation)}
       ${ticketList(tickets)}
       ${button(url, 'Ver mis entradas con código QR')}`
    ),
  }),

  reservationCancelled: ({ name, event, reservation, cancelledByAdmin = false, url }) => ({
    subject: `Reservación cancelada: ${event.title}`,
    html: layout(
      `Reservación cancelada`,
      `<p>Hola ${escape(name)}, ${
        cancelledByAdmin
          ? 'un administrador canceló tu reservación.'
          : 'tu reservación fue cancelada correctamente.'
      } Los espacios se liberaron y tus entradas digitales dejaron de ser válidas.</p>
       ${eventCard(event)}
       ${reservationSummary(reservation)}
       ${button(url, 'Explorar otros eventos')}`
    ),
  }),

  eventReminder: ({ name, event, reservation, url }) => ({
    subject: `Recordatorio: ${event.title} es pronto`,
    html: layout(
      `¡Tu evento se acerca!`,
      `<p>Hola ${escape(name)}, te recordamos que tu evento comienza en menos de 24 horas.</p>
       ${eventCard(event)}
       ${reservationSummary(reservation)}
       <p style="font-size:13px">Ten a mano tus entradas con código QR para ingresar.</p>
       ${button(url, 'Ver mis entradas')}`
    ),
  }),

  reportGenerated: ({ name, event, report, metrics = {}, url }) => ({
    subject: `Reporte generado: ${event.title}`,
    html: layout(
      `Reporte automático generado`,
      `<p>Hola ${escape(name)}, se generó el reporte ${escape(String(report.format).toUpperCase())} de tu evento.</p>
       ${eventCard(event)}
       <p style="margin:0 0 4px;font-size:14px">Reservaciones confirmadas: <strong>${escape(metrics.confirmedReservations ?? 0)}</strong></p>
       <p style="margin:0 0 4px;font-size:14px">Espacios reservados: <strong>${escape(metrics.reservedSpots ?? 0)}</strong> de ${escape(metrics.capacity ?? 0)} (${escape(metrics.occupancyPercent ?? 0)}% de ocupación)</p>
       <p style="margin:0 0 4px;font-size:14px">Generado: <strong>${escape(formatDateTime(report.generatedAt))}</strong></p>
       ${button(url, 'Ir a mi dashboard y descargar el reporte')}`
    ),
  }),
};

export { escape };
