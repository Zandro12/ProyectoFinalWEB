/**
 * Generador de CSV (UTF-8 con BOM para que Excel respete tildes y la ñ).
 * Protege contra "CSV injection": las celdas de texto que empiezan con = + - @ se prefijan con '.
 */
const enc = new TextEncoder();

function cell(value) {
  if (value === null || value === undefined) return '';
  let text = value instanceof Date ? value.toISOString() : String(value);
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

const row = (values) => values.map(cell).join(',');

export function buildCsv({ event, reservations, metrics, generatedAt, generatedBy }) {
  const lines = [];

  lines.push(row(['Reporte de evento']));
  lines.push(row(['Evento', event.title]));
  lines.push(row(['Fecha', event.date]));
  lines.push(row(['Ubicación', event.location]));
  lines.push(row(['Estado', event.status]));
  lines.push(row(['Organizador', event.organizerName]));
  lines.push(row(['Capacidad', event.capacity]));
  lines.push(row(['Espacios disponibles', event.availableSpots]));
  lines.push(row(['Precio', event.price, event.currency]));
  lines.push(row(['Generado', generatedAt]));
  lines.push(row(['Generado por', generatedBy]));
  lines.push('');

  lines.push(row(['Resumen']));
  lines.push(row(['Reservaciones confirmadas', metrics.confirmedReservations ?? 0]));
  lines.push(row(['Reservaciones canceladas', metrics.cancelledReservations ?? 0]));
  lines.push(row(['Espacios reservados', metrics.reservedSpots ?? 0]));
  lines.push(row(['Ocupación (%)', metrics.occupancyPercent ?? 0]));
  lines.push(row(['Ingresos estimados', metrics.estimatedRevenue ?? 0, event.currency]));
  lines.push('');

  lines.push(row(['Reservaciones']));
  lines.push(
    row(['Código', 'Asistente', 'Correo', 'Espacios', 'Total', 'Moneda', 'Estado', 'Creada', 'Cancelada'])
  );
  for (const r of reservations) {
    lines.push(
      row([
        r.code,
        r.userName,
        r.userEmail,
        r.quantity,
        r.totalPrice,
        r.currency,
        r.status,
        r.createdAt,
        r.cancelledAt,
      ])
    );
  }

  const body = enc.encode(lines.join('\r\n') + '\r\n');
  const bom = new Uint8Array([0xef, 0xbb, 0xbf]);
  const out = new Uint8Array(bom.length + body.length);
  out.set(bom, 0);
  out.set(body, bom.length);
  return out;
}
