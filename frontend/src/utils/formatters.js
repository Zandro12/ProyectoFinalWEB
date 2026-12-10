// Funciones y mapas de presentación compartidos por toda la UI: formateo de
// fechas/moneda/números/bytes en locale es-CR, y catálogos label+clases CSS
// para mostrar badges de estado (eventos, reservaciones, entradas, cron).

/** Formatea una fecha ISO al estilo "medium" en español (opcionalmente con hora). */
export function formatDateTime(isoString, { includeTime = true } = {}) {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';

  return new Intl.DateTimeFormat('es-CR', {
    dateStyle: 'medium',
    ...(includeTime ? { timeStyle: 'short' } : {}),
  }).format(date);
}

/** Convierte una fecha ISO al formato "YYYY-MM-DDTHH:mm" que espera un <input type="datetime-local">. */
export function toDatetimeLocalValue(isoString) {
  if (!isoString) return '';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Formatea un precio como moneda local; si es 0 muestra "Gratis" (para tarjetas de evento). */
export function formatPrice(price, currency = 'CRC') {
  const num = Number(price || 0);
  if (num === 0) return 'Gratis';
  try {
    return new Intl.NumberFormat('es-CR', {
      style: 'currency',
      currency: currency || 'CRC',
      maximumFractionDigits: currency === 'USD' ? 2 : 0,
    }).format(num);
  } catch {
    return `${currency} ${num.toLocaleString('es-CR')}`;
  }
}

/** Catálogo de estados de un evento: etiqueta visible + clases Tailwind para el badge. */
export const EVENT_STATUS_META = {
  published: { label: 'Publicado', classes: 'bg-emerald-100 text-emerald-800' },
  draft: { label: 'Borrador', classes: 'bg-amber-100 text-amber-800' },
  cancelled: { label: 'Cancelado', classes: 'bg-rose-100 text-rose-800' },
  completed: { label: 'Finalizado', classes: 'bg-slate-200 text-slate-700' },
};

/** Traduce el valor interno de modalidad del evento a la etiqueta mostrada en la UI. */
export const MODALITY_LABELS = {
  presencial: 'Presencial',
  virtual: 'Virtual',
  hibrido: 'Híbrido',
};

// ---------- Utilidades de la Parte 2 (reservaciones, entradas, reseñas, dashboards) ----------

// A diferencia de formatPrice, muestra siempre el monto (los ingresos en cero no son "Gratis").
export function formatMoney(amount, currency = 'CRC') {
  const num = Number(amount || 0);
  try {
    return new Intl.NumberFormat('es-CR', {
      style: 'currency',
      currency: currency || 'CRC',
      maximumFractionDigits: currency === 'USD' ? 2 : 0,
    }).format(num);
  } catch {
    return `${currency} ${num.toLocaleString('es-CR')}`;
  }
}

/** Formatea un número entero/decimal con separador de miles en locale es-CR. */
export function formatNumber(value) {
  return Number(value || 0).toLocaleString('es-CR');
}

/** Convierte un tamaño en bytes a la unidad legible más adecuada (B/KB/MB). */
export function formatBytes(bytes) {
  const size = Number(bytes || 0);
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

/** Badge de estado de una reservación (vista "Mis reservaciones" y dashboards). */
export const RESERVATION_STATUS_META = {
  confirmed: { label: 'Confirmada', classes: 'bg-emerald-100 text-emerald-800' },
  cancelled: { label: 'Cancelada', classes: 'bg-rose-100 text-rose-800' },
};

/** Badge de estado de una entrada/ticket QR (válida, ya usada al validar entrada, o cancelada). */
export const TICKET_STATUS_META = {
  valid: { label: 'Válida', classes: 'bg-emerald-100 text-emerald-800' },
  used: { label: 'Usada', classes: 'bg-slate-200 text-slate-700' },
  cancelled: { label: 'Cancelada', classes: 'bg-rose-100 text-rose-800' },
};

/** Badge de estado de una ejecución de cron job (panel admin → pestaña Cron). */
export const CRON_STATUS_META = {
  success: { label: 'Exitosa', classes: 'bg-emerald-100 text-emerald-800' },
  partial: { label: 'Parcial', classes: 'bg-amber-100 text-amber-800' },
  failed: { label: 'Fallida', classes: 'bg-rose-100 text-rose-800' },
  running: { label: 'En curso', classes: 'bg-sky-100 text-sky-800' },
};

/** Nombre legible de cada job programado (coincide con los ids usados en backend/src/jobs/scheduler.js). */
export const CRON_JOB_LABELS = {
  'daily-reports': 'Reportes diarios',
  'event-reminders': 'Recordatorios de eventos',
};

/** Etiqueta plural de cada rol, usada en filtros y tablas del panel admin. */
export const ROLE_LABELS = {
  admin: 'Administradores',
  organizer: 'Organizadores',
  attendee: 'Asistentes',
};

// ¿El evento ya inició? (las reservaciones y cancelaciones se cierran en ese momento)
export function hasEventStarted(isoString) {
  if (!isoString) return false;
  return new Date(isoString).getTime() <= Date.now();
}
