/**
 * Generador de PDF 1.4 sin dependencias (funciona en el runtime de Workers).
 * Usa las fuentes estándar Helvetica y Helvetica-Bold con codificación WinAnsi (tildes y ñ incluidas).
 */
const PAGE_W = 595; // A4 en puntos
const PAGE_H = 842;
const MARGIN = 40;
const ROW_H = 16;

// Columnas de la tabla de reservaciones: [título, ancho, alineación]
const COLUMNS = [
  ['Código', 86, 'left'],
  ['Asistente', 140, 'left'],
  ['Esp.', 34, 'right'],
  ['Total', 70, 'right'],
  ['Estado', 66, 'left'],
  ['Creada', 100, 'left'],
];

/** Convierte a texto Latin-1 seguro para el PDF (caracteres fuera de Latin-1 pasan a "?"). */
function latin1(value) {
  const text = String(value ?? '').normalize('NFC');
  let out = '';
  for (const ch of text) {
    const code = ch.codePointAt(0);
    if (code === 0x20ac) out += '\x80';
    else if (code < 32) out += ' ';
    else out += code <= 255 ? ch : '?';
  }
  return out;
}

const esc = (text) => latin1(text).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');

// Ancho aproximado de Helvetica (promedio 0.5 em) para recortar textos largos en la tabla.
function fit(text, width, size) {
  const max = Math.max(1, Math.floor(width / (size * 0.5)));
  const t = latin1(text);
  return t.length > max ? `${t.slice(0, Math.max(1, max - 1))}.` : t;
}

function formatDate(value) {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  // Hora de Costa Rica (UTC-6, sin horario de verano).
  const cr = new Date(d.getTime() - 6 * 3600 * 1000);
  return cr.toISOString().slice(0, 16).replace('T', ' ');
}

const money = (amount, currency) =>
  `${Number(amount || 0).toLocaleString('en-US', { maximumFractionDigits: 0 })} ${currency || ''}`.trim();

class Page {
  constructor() {
    this.ops = [];
  }

  text(x, y, str, { size = 10, bold = false, color = '0 0 0' } = {}) {
    this.ops.push(`BT /${bold ? 'F2' : 'F1'} ${size} Tf ${color} rg ${x} ${y} Td (${esc(str)}) Tj ET`);
  }

  rect(x, y, w, h, color) {
    this.ops.push(`${color} rg ${x} ${y} ${w} ${h} re f`);
  }

  line(x1, y1, x2, y2, color = '0.8 0.8 0.8') {
    this.ops.push(`${color} RG 0.5 w ${x1} ${y1} m ${x2} ${y2} l S`);
  }
}

export function buildPdf({ event, reservations, metrics, generatedAt, generatedBy }) {
  const pages = [];
  let page;
  let y;

  const newPage = () => {
    page = new Page();
    pages.push(page);
    y = PAGE_H - MARGIN;
  };

  const tableHeader = () => {
    page.rect(MARGIN, y - 4, PAGE_W - MARGIN * 2, ROW_H, '0.31 0.27 0.9');
    let x = MARGIN + 4;
    for (const [title, width, align] of COLUMNS) {
      const tx = align === 'right' ? x + width - 8 - title.length * 4.6 : x;
      page.text(tx, y, title, { size: 9, bold: true, color: '1 1 1' });
      x += width;
    }
    y -= ROW_H + 2;
  };

  // ---- Portada con datos del evento ----
  newPage();
  page.rect(0, PAGE_H - 70, PAGE_W, 70, '0.31 0.27 0.9');
  page.text(MARGIN, PAGE_H - 38, 'EventHub', { size: 22, bold: true, color: '1 1 1' });
  page.text(MARGIN, PAGE_H - 58, 'Reporte de evento', { size: 11, color: '1 1 1' });
  y = PAGE_H - 105;

  page.text(MARGIN, y, fit(event.title, PAGE_W - MARGIN * 2, 18), { size: 18, bold: true });
  y -= 26;

  const details = [
    ['Fecha', formatDate(event.date)],
    ['Ubicación', event.location],
    ['Estado', event.status],
    ['Organizador', event.organizerName],
    ['Capacidad', event.capacity],
    ['Espacios disponibles', event.availableSpots],
    ['Precio', money(event.price, event.currency)],
    ['Generado', formatDate(generatedAt)],
    ['Generado por', generatedBy],
  ];
  for (const [label, value] of details) {
    page.text(MARGIN, y, `${label}:`, { size: 10, bold: true, color: '0.35 0.35 0.4' });
    page.text(MARGIN + 130, y, fit(value ?? '', PAGE_W - MARGIN * 2 - 130, 10), { size: 10 });
    y -= 15;
  }

  // ---- Resumen y barra de ocupación ----
  y -= 14;
  page.text(MARGIN, y, 'Resumen', { size: 14, bold: true });
  y -= 20;
  const summary = [
    ['Reservaciones confirmadas', metrics.confirmedReservations ?? 0],
    ['Reservaciones canceladas', metrics.cancelledReservations ?? 0],
    ['Espacios reservados', `${metrics.reservedSpots ?? 0} de ${metrics.capacity ?? event.capacity ?? 0}`],
    ['Ingresos estimados', money(metrics.estimatedRevenue, event.currency)],
  ];
  for (const [label, value] of summary) {
    page.text(MARGIN, y, label, { size: 10, color: '0.35 0.35 0.4' });
    page.text(MARGIN + 170, y, String(value), { size: 10, bold: true });
    y -= 15;
  }

  const occupancy = Math.min(100, Math.max(0, Number(metrics.occupancyPercent) || 0));
  y -= 6;
  page.text(MARGIN, y, `Ocupación: ${occupancy}%`, { size: 10, bold: true });
  y -= 14;
  const barW = PAGE_W - MARGIN * 2;
  page.rect(MARGIN, y, barW, 10, '0.9 0.9 0.93');
  if (occupancy > 0) page.rect(MARGIN, y, (barW * occupancy) / 100, 10, '0.31 0.27 0.9');
  y -= 34;

  // ---- Tabla de reservaciones ----
  page.text(MARGIN, y, `Reservaciones (${reservations.length})`, { size: 14, bold: true });
  y -= 22;

  if (reservations.length === 0) {
    page.text(MARGIN, y, 'Este evento aún no tiene reservaciones.', { size: 10, color: '0.35 0.35 0.4' });
  } else {
    tableHeader();
    for (const r of reservations) {
      if (y < MARGIN + 30) {
        newPage();
        tableHeader();
      }
      const cells = [
        r.code,
        r.userName,
        r.quantity,
        money(r.totalPrice, ''),
        r.status === 'confirmed' ? 'Confirmada' : r.status === 'cancelled' ? 'Cancelada' : r.status,
        formatDate(r.createdAt),
      ];
      let x = MARGIN + 4;
      COLUMNS.forEach(([, width, align], i) => {
        const value = fit(cells[i], width - 8, 9);
        const tx = align === 'right' ? x + width - 8 - value.length * 4.6 : x;
        page.text(tx, y, value, { size: 9, color: r.status === 'cancelled' ? '0.6 0.6 0.6' : '0 0 0' });
        x += width;
      });
      page.line(MARGIN, y - 5, PAGE_W - MARGIN, y - 5, '0.9 0.9 0.93');
      y -= ROW_H;
    }
  }

  // ---- Pie de página con numeración ----
  pages.forEach((p, i) => {
    p.text(MARGIN, 22, `EventHub - Reporte generado el ${formatDate(generatedAt)}`, { size: 8, color: '0.5 0.5 0.55' });
    p.text(PAGE_W - MARGIN - 60, 22, `Página ${i + 1} de ${pages.length}`, { size: 8, color: '0.5 0.5 0.55' });
  });

  return serialize(pages);
}

/** Arma la estructura del PDF (objetos, tabla xref y trailer). */
function serialize(pages) {
  // Objetos: 1 Catalog, 2 Pages, 3 Helvetica, 4 Helvetica-Bold, luego (Page, Contenido) por página.
  const objects = [];
  const pageObjIds = pages.map((_, i) => 5 + i * 2);

  objects[1] = '<< /Type /Catalog /Pages 2 0 R >>';
  objects[2] = `<< /Type /Pages /Kids [${pageObjIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pages.length} >>`;
  objects[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>';
  objects[4] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>';

  pages.forEach((p, i) => {
    const pageId = 5 + i * 2;
    const contentId = pageId + 1;
    const stream = p.ops.join('\n');
    objects[pageId] =
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] ` +
      `/Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentId} 0 R >>`;
    objects[contentId] = `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`;
  });

  let out = '%PDF-1.4\n%\xE2\xE3\xCF\xD3\n';
  const offsets = [];
  for (let id = 1; id < objects.length; id += 1) {
    offsets[id] = out.length;
    out += `${id} 0 obj\n${objects[id]}\nendobj\n`;
  }

  const xrefAt = out.length;
  out += `xref\n0 ${objects.length}\n0000000000 65535 f \n`;
  for (let id = 1; id < objects.length; id += 1) {
    out += `${String(offsets[id]).padStart(10, '0')} 00000 n \n`;
  }
  out += `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xrefAt}\n%%EOF\n`;

  // Todo el contenido es Latin-1 (ver latin1()), así que cada carácter equivale a un byte.
  const bytes = new Uint8Array(out.length);
  for (let i = 0; i < out.length; i += 1) bytes[i] = out.charCodeAt(i) & 0xff;
  return bytes;
}
