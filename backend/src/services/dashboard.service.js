// Service de analíticas/dashboards: agrega estadísticas de eventos,
// reservaciones, ocupación e ingresos estimados para el panel del
// organizador y el panel de administrador. Delega las consultas agregadas
// de MongoDB al repository y aquí solo da formato/combina los resultados.
import { dashboardRepository as repo } from '../repositories/dashboard.repository.js';
import { AppError } from '../utils/AppError.js';
import {
  EVENT_STATUS_VALUES,
  RESERVATION_STATUS,
  ROLE_VALUES,
  ROLES,
} from '../utils/constants.js';
import { escapeRegex, parsePagination, buildPaginatedResponse } from '../utils/pagination.js';

// Las fechas de las series y de los filtros se interpretan en hora de Costa Rica (UTC-6, sin horario de verano).
const TIMEZONE = 'America/Costa_Rica';
const UTC_OFFSET = '-06:00';
const DAY_MS = 24 * 3600 * 1000;

const dayFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});
const dayKey = (date) => dayFormatter.format(date); // YYYY-MM-DD

// Redondea a N decimales (por defecto 1), tratando null/undefined como 0.
const round = (value, decimals = 1) => {
  const factor = 10 ** decimals;
  return Math.round((value || 0) * factor) / factor;
};
// Porcentaje seguro: evita división entre cero cuando total es 0.
const percent = (part, total) => (total > 0 ? round((part / total) * 100, 1) : 0);

// Arranca un contador en 0 para cada clave (ej: cada status posible) para que el
// front siempre reciba todos los estados aunque no tengan datos todavía.
const emptyCounts = (keys) => Object.fromEntries(keys.map((k) => [k, 0]));

// Inicio y fin de día en hora de Costa Rica para filtros "desde/hasta" (si solo se manda la fecha).
const startOfDay = (value) => (/^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00.000${UTC_OFFSET}`) : new Date(value));
const endOfDay = (value) => (/^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T23:59:59.999${UTC_OFFSET}`) : new Date(value));

function buildDateRange(from, to) {
  const range = {};
  if (from) range.$gte = startOfDay(from);
  if (to) range.$lte = endOfDay(to);
  return Object.keys(range).length ? range : null;
}

// Serie diaria completa: los días sin reservaciones aparecen con ceros.
function buildSeries(rows = [], days, now) {
  const byDate = new Map(rows.map((r) => [r._id, r]));
  const points = [];
  for (let i = days - 1; i >= 0; i -= 1) {
    const date = dayKey(new Date(now.getTime() - i * DAY_MS));
    const row = byDate.get(date);
    points.push({
      date,
      reservations: row?.reservations || 0,
      spots: row?.spots || 0,
      revenue: row?.revenue || 0,
    });
  }
  return {
    days,
    timezone: TIMEZONE,
    from: points[0].date,
    to: points[points.length - 1].date,
    points,
  };
}

const seriesStart = (days, now) => startOfDay(dayKey(new Date(now.getTime() - (days - 1) * DAY_MS)));

// Resume el conteo y los cupos de reservaciones confirmadas vs. canceladas.
function summarizeReservations(byStatus = []) {
  const get = (status) => {
    const row = byStatus.find((r) => r._id === status);
    return { count: row?.count || 0, spots: row?.spots || 0 };
  };
  const confirmed = get(RESERVATION_STATUS.CONFIRMED);
  const cancelled = get(RESERVATION_STATUS.CANCELLED);
  return { confirmed, cancelled, total: confirmed.count + cancelled.count };
}

// Cuenta eventos por status (borrador, publicado, cancelado, etc.), incluyendo ceros.
function summarizeEventStatus(byStatus = []) {
  const counts = emptyCounts(EVENT_STATUS_VALUES);
  for (const row of byStatus) counts[row._id] = row.count;
  return counts;
}

// Une cada evento con su ocupación y las estadísticas de sus reservaciones confirmadas.
function decorateEvents(events, statsRows) {
  const stats = new Map(statsRows.map((s) => [String(s._id), s]));
  return events.map((event) => {
    const reserved = Math.max(0, event.capacity - event.availableSpots);
    const s = stats.get(String(event._id));
    return {
      ...event,
      reservedSpots: reserved,
      occupancyPercent: percent(reserved, event.capacity),
      confirmedReservations: s?.reservations || 0,
      estimatedRevenue: s?.revenue || 0,
    };
  });
}

export const dashboardService = {
  /**
   * Dashboard del organizador. Un organizador ve solo sus eventos; un administrador ve toda la plataforma
   * o, si manda organizerId, los de ese organizador.
   */
  async organizer({ days = 30, eventsLimit = 10, organizerId }, currentUser) {
    const isAdmin = currentUser.role === ROLES.ADMIN;
    if (!isAdmin && organizerId && organizerId !== String(currentUser._id)) {
      throw AppError.forbidden('Solo puedes consultar el dashboard de tus propios eventos');
    }

    const targetOrganizer = isAdmin ? organizerId : String(currentUser._id);
    const match = targetOrganizer ? { organizer: repo.toObjectId(targetOrganizer) } : {};
    const now = new Date();

    const [events, eventIds] = await Promise.all([
      repo.eventsOverview({ match, now, eventsLimit }),
      targetOrganizer ? repo.eventIds(match) : Promise.resolve(null),
    ]);
    const reservations = await repo.reservationsOverview({
      eventIds,
      since: seriesStart(days, now),
      timezone: TIMEZONE,
    });

    const occupancy = events.occupancy[0] || { capacity: 0, available: 0 };
    const reserved = Math.max(0, occupancy.capacity - occupancy.available);
    const shownEvents = events.perEvent;
    const perEventStats = await repo.perEventReservationStats(shownEvents.map((e) => e._id));
    const activeInfo = events.active[0] || { count: 0, availableSpots: 0 };

    return {
      scope: targetOrganizer ? { type: 'organizer', organizerId: targetOrganizer } : { type: 'platform' },
      generatedAt: now.toISOString(),
      events: {
        total: events.byStatus.reduce((acc, r) => acc + r.count, 0),
        byStatus: summarizeEventStatus(events.byStatus),
        active: activeInfo.count,
        upcoming: decorateEvents(events.upcoming, await repo.perEventReservationStats(events.upcoming.map((e) => e._id))),
      },
      reservations: summarizeReservations(reservations.byStatus),
      spots: {
        availableInActiveEvents: activeInfo.availableSpots,
        capacity: occupancy.capacity,
        reserved,
      },
      occupancy: {
        globalPercent: percent(reserved, occupancy.capacity),
        byEvent: decorateEvents(shownEvents, perEventStats),
      },
      revenue: {
        estimated: reservations.revenue.map((r) => ({ currency: r._id, amount: r.amount })),
      },
      recentSeries: buildSeries(reservations.series, days, now),
    };
  },

  // Dashboard del administrador: estadísticas generales de toda la plataforma.
  async admin({ days = 30 }) {
    const now = new Date();
    const [events, reservations, usersByRole, publishingOrganizers, byCategory, reviews] = await Promise.all([
      repo.eventsOverview({ match: {}, now, eventsLimit: 1 }),
      repo.reservationsOverview({ eventIds: null, since: seriesStart(days, now), timezone: TIMEZONE }),
      repo.usersOverview(),
      repo.organizersWithPublishedEvents(),
      repo.platformEventsBreakdown(),
      repo.reviewsOverview(),
    ]);

    const roleRows = Object.fromEntries(usersByRole.map((r) => [r._id, r]));
    const byRole = Object.fromEntries(ROLE_VALUES.map((role) => [role, roleRows[role]?.total || 0]));
    const occupancy = events.occupancy[0] || { capacity: 0, available: 0 };
    const reserved = Math.max(0, occupancy.capacity - occupancy.available);
    const activeInfo = events.active[0] || { count: 0, availableSpots: 0 };

    return {
      generatedAt: now.toISOString(),
      users: {
        total: Object.values(byRole).reduce((a, b) => a + b, 0),
        active: usersByRole.reduce((acc, r) => acc + r.active, 0),
        byRole,
        activeOrganizers: roleRows[ROLES.ORGANIZER]?.active || 0,
        organizersWithPublishedEvents: publishingOrganizers.length,
      },
      events: {
        total: events.byStatus.reduce((acc, r) => acc + r.count, 0),
        byStatus: summarizeEventStatus(events.byStatus),
        active: activeInfo.count,
        byCategory,
      },
      reservations: summarizeReservations(reservations.byStatus),
      spots: {
        availableInActiveEvents: activeInfo.availableSpots,
        capacity: occupancy.capacity,
        reserved,
      },
      occupancy: { globalPercent: percent(reserved, occupancy.capacity) },
      revenue: {
        estimated: reservations.revenue.map((r) => ({ currency: r._id, amount: r.amount })),
      },
      reviews: {
        total: reviews.counts.total,
        visible: reviews.counts.visible,
        hidden: reviews.counts.hidden,
        averageRating: round(reviews.average, 2),
        recent: reviews.recent,
        recentlyModerated: reviews.recentlyModerated,
      },
      recentSeries: buildSeries(reservations.series, days, now),
    };
  },

  // Listado administrativo de todos los eventos con filtros, ocupación y reservaciones.
  async listEvents(query = {}) {
    const { page, limit, skip } = parsePagination(query, { defaultLimit: 10, maxLimit: 50 });
    const match = {};
    if (query.status) match.status = query.status;
    if (query.category) match.category = repo.toObjectId(query.category);
    if (query.organizer) match.organizer = repo.toObjectId(query.organizer);
    if (query.search) match.title = new RegExp(escapeRegex(query.search), 'i');
    const range = buildDateRange(query.from, query.to);
    if (range) match.date = range;

    const { items, total } = await repo.listEvents({ match, skip, limit });
    const stats = await repo.perEventReservationStats(items.map((e) => e._id));
    return buildPaginatedResponse({ items: decorateEvents(items, stats), total, page, limit });
  },

  // Listado administrativo de todas las reservaciones con filtros.
  async listReservations(query = {}) {
    const { page, limit, skip } = parsePagination(query, { defaultLimit: 10, maxLimit: 50 });
    const filter = {};
    if (query.status) filter.status = query.status;
    if (query.event) filter.event = query.event;
    if (query.user) filter.user = query.user;
    if (query.search) filter.code = new RegExp(`^${escapeRegex(query.search.toUpperCase())}`);
    const range = buildDateRange(query.from, query.to);
    if (range) filter.createdAt = range;

    const { items, total } = await repo.listReservations({ filter, skip, limit });
    return buildPaginatedResponse({ items, total, page, limit });
  },
};
