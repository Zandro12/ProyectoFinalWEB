<script setup>
// Dashboard de analíticas para organizador (sus propios eventos) y admin
// (toda la plataforma, mismo endpoint con alcance ampliado por el backend).
// Incluye también el validador de entradas QR y el panel de generación de reportes.
import { computed, onMounted, ref } from 'vue';
import {
  CalendarCheck,
  CalendarDays,
  Ticket,
  Ban,
  Users,
  Percent,
  Banknote,
  RefreshCw,
  Loader2,
  TrendingUp,
} from '@lucide/vue';
import StatCard from '@/components/ui/StatCard.vue';
import MiniBarChart from '@/components/charts/MiniBarChart.vue';
import TicketValidator from '@/components/organizer/TicketValidator.vue';
import ReportsPanel from '@/components/organizer/ReportsPanel.vue';
import { api, getErrorMessage } from '@/services/api';
import { useAuthStore } from '@/stores/auth.store';
import { useToastStore } from '@/stores/toast.store';
import {
  EVENT_STATUS_META,
  formatDateTime,
  formatMoney,
  formatNumber,
} from '@/utils/formatters';

const auth = useAuthStore();
const toast = useToastStore();

const stats = ref(null);
const loading = ref(true);
const days = ref(30);

// Trae las métricas del dashboard (GET /dashboard/organizer) para el rango
// de días seleccionado: eventos, reservaciones, ocupación, ingresos y serie reciente.
async function load() {
  loading.value = true;
  try {
    const { data } = await api.get('/dashboard/organizer', { params: { days: days.value, eventsLimit: 20 } });
    stats.value = data.data;
  } catch (err) {
    toast.error(getErrorMessage(err, 'No se pudo cargar el dashboard'));
  } finally {
    loading.value = false;
  }
}

// Eventos para el validador y los reportes (sin repetir, ordenados por nombre).
const eventOptions = computed(() => {
  if (!stats.value) return [];
  const map = new Map();
  [...stats.value.occupancy.byEvent, ...stats.value.events.upcoming].forEach((e) => {
    map.set(e._id, { _id: e._id, title: e.title });
  });
  return [...map.values()].sort((a, b) => a.title.localeCompare(b.title, 'es'));
});

// Texto de ingresos estimados, concatenando montos cuando hay más de una moneda.
const revenueText = computed(() => {
  const list = stats.value?.revenue.estimated || [];
  if (!list.length) return formatMoney(0);
  return list.map((r) => formatMoney(r.amount, r.currency)).join(' + ');
});

// Adapta la serie temporal de reservaciones al formato {date, value} que espera MiniBarChart.
const chartPoints = computed(() =>
  (stats.value?.recentSeries.points || []).map((p) => ({ date: p.date, value: p.reservations }))
);

// Color de la barra de ocupación según qué tan lleno está el evento (rojo/ámbar/índigo).
const occupancyColor = (pct) => (pct >= 90 ? 'bg-rose-500' : pct >= 60 ? 'bg-amber-500' : 'bg-indigo-600');

onMounted(load);
</script>

<template>
  <div class="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 class="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
          Dashboard del organizador
        </h1>
        <p class="mt-1 text-sm text-slate-600">
          {{
            auth.isAdmin
              ? 'Vista de toda la plataforma.'
              : 'Resumen de tus eventos, reservaciones, ocupación e ingresos.'
          }}
        </p>
      </div>

      <div class="flex items-center gap-2">
        <select v-model.number="days" class="input-field !w-auto !py-2" aria-label="Periodo" @change="load">
          <option :value="7">Últimos 7 días</option>
          <option :value="30">Últimos 30 días</option>
          <option :value="90">Últimos 90 días</option>
        </select>
        <button type="button" class="btn-secondary !px-3" title="Actualizar" :disabled="loading" @click="load">
          <RefreshCw class="h-4 w-4" :class="loading ? 'animate-spin' : ''" />
        </button>
      </div>
    </div>

    <div v-if="loading && !stats" class="flex justify-center py-24">
      <Loader2 class="h-9 w-9 animate-spin text-indigo-600" />
    </div>

    <template v-else-if="stats">
      <!-- Indicadores -->
      <div class="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Eventos creados"
          :value="formatNumber(stats.events.total)"
          :hint="`${stats.events.byStatus.draft} en borrador · ${stats.events.byStatus.cancelled} cancelados`"
          :icon="CalendarDays"
        />
        <StatCard
          label="Eventos activos"
          :value="formatNumber(stats.events.active)"
          hint="Publicados con fecha futura"
          :icon="CalendarCheck"
          tone="emerald"
        />
        <StatCard
          label="Reservaciones confirmadas"
          :value="formatNumber(stats.reservations.confirmed.count)"
          :hint="`${formatNumber(stats.reservations.confirmed.spots)} espacios reservados`"
          :icon="Ticket"
          tone="sky"
        />
        <StatCard
          label="Reservaciones canceladas"
          :value="formatNumber(stats.reservations.cancelled.count)"
          :hint="`${formatNumber(stats.reservations.cancelled.spots)} espacios liberados`"
          :icon="Ban"
          tone="rose"
        />
        <StatCard
          label="Espacios disponibles"
          :value="formatNumber(stats.spots.availableInActiveEvents)"
          hint="En eventos activos"
          :icon="Users"
          tone="amber"
        />
        <StatCard
          label="Ocupación global"
          :value="`${stats.occupancy.globalPercent}%`"
          :hint="`${formatNumber(stats.spots.reserved)} de ${formatNumber(stats.spots.capacity)} espacios`"
          :icon="Percent"
        />
        <StatCard
          label="Ingresos estimados"
          :value="revenueText"
          hint="Reservaciones confirmadas"
          :icon="Banknote"
          tone="emerald"
          class="sm:col-span-2"
        />
      </div>

      <!-- Serie reciente + próximos eventos -->
      <div class="mt-6 grid gap-6 lg:grid-cols-3">
        <section class="card p-5 sm:p-6 lg:col-span-2">
          <h2 class="flex items-center gap-2 text-sm font-bold tracking-wide text-slate-900 uppercase">
            <TrendingUp class="h-5 w-5 text-indigo-600" />
            Reservaciones recientes
          </h2>
          <div class="mt-4">
            <MiniBarChart :points="chartPoints" label="reservaciones" />
          </div>
        </section>

        <section class="card p-5 sm:p-6">
          <h2 class="text-sm font-bold tracking-wide text-slate-900 uppercase">Próximos eventos</h2>
          <p v-if="!stats.events.upcoming.length" class="mt-4 text-sm text-slate-500">
            No tienes eventos próximos publicados.
          </p>
          <ul v-else class="mt-3 divide-y divide-slate-100">
            <li v-for="e in stats.events.upcoming" :key="e._id" class="py-2.5">
              <p class="truncate text-sm font-bold text-slate-900">{{ e.title }}</p>
              <p class="text-xs text-slate-500">{{ formatDateTime(e.date) }}</p>
              <div class="mt-1.5 flex items-center gap-2">
                <div class="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                  <div class="h-full rounded-full" :class="occupancyColor(e.occupancyPercent)" :style="{ width: `${e.occupancyPercent}%` }"></div>
                </div>
                <span class="text-[11px] font-semibold text-slate-600">{{ e.occupancyPercent }}%</span>
              </div>
            </li>
          </ul>
        </section>
      </div>

      <!-- Ocupación por evento -->
      <section class="card mt-6 overflow-hidden">
        <div class="px-5 pt-5 sm:px-6">
          <h2 class="text-sm font-bold tracking-wide text-slate-900 uppercase">Ocupación por evento</h2>
          <p class="mt-1 text-xs text-slate-500">Eventos publicados y finalizados.</p>
        </div>
        <p v-if="!stats.occupancy.byEvent.length" class="px-6 py-8 text-center text-sm text-slate-500">
          Aún no hay eventos publicados.
        </p>
        <div v-else class="mt-3 overflow-x-auto">
          <table class="min-w-full divide-y divide-slate-200 text-sm">
            <thead class="bg-slate-50 text-left text-xs font-bold tracking-wider text-slate-500 uppercase">
              <tr>
                <th class="px-5 py-3">Evento</th>
                <th class="px-4 py-3">Estado</th>
                <th class="px-4 py-3">Ocupación</th>
                <th class="px-4 py-3 text-right">Reservaciones</th>
                <th class="px-5 py-3 text-right">Ingresos</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 bg-white">
              <tr v-for="e in stats.occupancy.byEvent" :key="e._id" class="hover:bg-slate-50">
                <td class="px-5 py-3">
                  <RouterLink
                    :to="{ name: 'event-detail', params: { slug: e.slug } }"
                    class="font-bold text-slate-900 hover:text-indigo-600"
                  >
                    {{ e.title }}
                  </RouterLink>
                  <p class="text-xs text-slate-500">{{ formatDateTime(e.date) }}</p>
                </td>
                <td class="px-4 py-3">
                  <span class="rounded-lg px-2.5 py-0.5 text-xs font-bold" :class="(EVENT_STATUS_META[e.status] || {}).classes">
                    {{ (EVENT_STATUS_META[e.status] || {}).label || e.status }}
                  </span>
                </td>
                <td class="min-w-44 px-4 py-3">
                  <div class="flex items-center gap-2">
                    <div class="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                      <div class="h-full rounded-full" :class="occupancyColor(e.occupancyPercent)" :style="{ width: `${e.occupancyPercent}%` }"></div>
                    </div>
                    <span class="w-12 text-right text-xs font-bold text-slate-700">{{ e.occupancyPercent }}%</span>
                  </div>
                  <p class="mt-0.5 text-[11px] text-slate-500">{{ e.reservedSpots }} de {{ e.capacity }} espacios</p>
                </td>
                <td class="px-4 py-3 text-right font-semibold text-slate-800">{{ e.confirmedReservations }}</td>
                <td class="px-5 py-3 text-right font-semibold text-slate-800">
                  {{ formatMoney(e.estimatedRevenue, e.currency) }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <!-- Validador y reportes -->
      <div class="mt-6 grid gap-6 lg:grid-cols-2">
        <TicketValidator :events="eventOptions" />
        <ReportsPanel :events="eventOptions" />
      </div>
    </template>
  </div>
</template>
