export function formatDateTime(isoString, { includeTime = true } = {}) {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';

  return new Intl.DateTimeFormat('es-CR', {
    dateStyle: 'medium',
    ...(includeTime ? { timeStyle: 'short' } : {}),
  }).format(date);
}

export function toDatetimeLocalValue(isoString) {
  if (!isoString) return '';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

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

export const EVENT_STATUS_META = {
  published: { label: 'Publicado', classes: 'bg-emerald-100 text-emerald-800' },
  draft: { label: 'Borrador', classes: 'bg-amber-100 text-amber-800' },
  cancelled: { label: 'Cancelado', classes: 'bg-rose-100 text-rose-800' },
  completed: { label: 'Finalizado', classes: 'bg-slate-200 text-slate-700' },
};

export const MODALITY_LABELS = {
  presencial: 'Presencial',
  virtual: 'Virtual',
  hibrido: 'Híbrido',
};
