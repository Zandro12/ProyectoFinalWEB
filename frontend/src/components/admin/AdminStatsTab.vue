<script setup>
// Pestaña del Panel de Administrador con las estadísticas globales de la
// plataforma: usuarios, eventos, reservaciones, ocupación, ingresos, reseñas
// y la serie temporal de reservaciones de los últimos N días.
import { computed, onMounted, ref } from 'vue';
import {
  Users,
  CalendarDays,
  Ticket,
  Percent,
  Banknote,
  Star,
  Loader2,
  RefreshCw,
  EyeOff,
} from '@lucide/vue';
import StatCard from '@/components/ui/StatCard.vue';
import StarRating from '@/components/ui/StarRating.vue';
import MiniBarChart from '@/components/charts/MiniBarChart.vue';
import { api, getErrorMessage } from '@/services/api';
import { useToastStore } from '@/stores/toast.store';
import {
  EVENT_STATUS_META,
  ROLE_LABELS,
  formatDateTime,
  formatMoney,
  formatNumber,
} from '@/utils/formatters';

const toast = useToastStore();
const stats = ref(null);
const loading = ref(true);
const days = ref(30);

/** Carga el resumen de estadísticas globales de admin para la ventana de `days` días. */
async function load() {
  loading.value = true;
  try {
    const { data } = await api.get('/dashboard/admin', { params: { days: days.value } });
    stats.value = data.data;
  } catch (err) {
    toast.error(getErrorMessage(err, 'No se pudieron cargar las estadísticas'));
  } finally {
    loading.value = false;
  }
}

// Ingresos estimados; puede venir en varias monedas, por eso se unen con "+".
const revenueText = computed(() => {
  const list = stats.value?.revenue.estimated || [];
  return list.length ? list.map((r) => formatMoney(r.amount, r.currency)).join(' + ') : formatMoney(0);
});
// Adapta la serie temporal del backend al formato {date, value} que espera MiniBarChart.
const chartPoints = computed(() =>
  (stats.value?.recentSeries.points || []).map((p) => ({ date: p.date, value: p.reservations }))
);
// Valor máximo entre categorías, usado para escalar las barras de progreso (evita división por 0).
const maxCategory = computed(() => Math.max(1, ...(stats.value?.events.byCategory || []).map((c) => c.count)));

onMounted(load);
</script>

<template>
  <div class="mt-6">
    <div class="flex items-center justify-end gap-2">
      <select v-model.number="days" class="input-field !w-auto !py-2" aria-label="Periodo" @change="load">
        <option :value="7">Últimos 7 días</option>
        <option :value="30">Últimos 30 días</option>
        <option :value="90">Últimos 90 días</option>
      </select>
      <button type="button" class="btn-secondary !px-3" title="Actualizar" :disabled="loading" @click="load">
        <RefreshCw class="h-4 w-4" :class="loading ? 'animate-spin' : ''" />
      </button>
    </div>

    <div v-if="loading && !stats" class="flex justify-center py-20">
      <Loader2 class="h-8 w-8 animate-spin text-indigo-600" />
    </div>

    <div v-else-if="stats" class="mt-4 space-y-6">
      <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Usuarios"
          :value="formatNumber(stats.users.total)"
          :hint="`${stats.users.active} activos`"
          :icon="Users"
        />
        <StatCard
          label="Organizadores activos"
          :value="formatNumber(stats.users.activeOrganizers)"
          :hint="`${stats.users.organizersWithPublishedEvents} con eventos publicados`"
          :icon="Users"
          tone="sky"
        />
        <StatCard
          label="Eventos"
          :value="formatNumber(stats.events.total)"
          :hint="`${stats.events.active} activos`"
          :icon="CalendarDays"
          tone="emerald"
        />
        <StatCard
          label="Reservaciones"
          :value="formatNumber(stats.reservations.total)"
          :hint="`${stats.reservations.confirmed.count} confirmadas · ${stats.reservations.cancelled.count} canceladas`"
          :icon="Ticket"
          tone="amber"
        />
        <StatCard
          label="Ocupación global"
          :value="`${stats.occupancy.globalPercent}%`"
          :hint="`${formatNumber(stats.spots.reserved)} de ${formatNumber(stats.spots.capacity)} espacios`"
          :icon="Percent"
        />
        <StatCard label="Ingresos estimados" :value="revenueText" :icon="Banknote" tone="emerald" class="sm:col-span-2" />
        <StatCard
          label="Calificación promedio"
          :value="stats.reviews.total ? stats.reviews.averageRating.toFixed(2) : '—'"
          :hint="`${stats.reviews.visible} visibles · ${stats.reviews.hidden} ocultas`"
          :icon="Star"
          tone="amber"
        />
      </div>

      <div class="grid gap-6 lg:grid-cols-3">
        <section class="card p-5 lg:col-span-2">
          <h2 class="text-sm font-bold tracking-wide text-slate-900 uppercase">Reservaciones de la plataforma</h2>
          <div class="mt-4"><MiniBarChart :points="chartPoints" /></div>
        </section>

        <section class="card p-5">
          <h2 class="text-sm font-bold tracking-wide text-slate-900 uppercase">Usuarios por rol</h2>
          <ul class="mt-3 space-y-2 text-sm">
            <li v-for="(count, role) in stats.users.byRole" :key="role" class="flex items-center justify-between">
              <span class="text-slate-600">{{ ROLE_LABELS[role] || role }}</span>
              <span class="font-bold text-slate-900">{{ count }}</span>
            </li>
          </ul>
          <h2 class="mt-5 text-sm font-bold tracking-wide text-slate-900 uppercase">Eventos por estado</h2>
          <ul class="mt-3 space-y-2 text-sm">
            <li v-for="(count, status) in stats.events.byStatus" :key="status" class="flex items-center justify-between">
              <span class="rounded-lg px-2.5 py-0.5 text-xs font-bold" :class="(EVENT_STATUS_META[status] || {}).classes">
                {{ (EVENT_STATUS_META[status] || {}).label || status }}
              </span>
              <span class="font-bold text-slate-900">{{ count }}</span>
            </li>
          </ul>
        </section>
      </div>

      <div class="grid gap-6 lg:grid-cols-2">
        <section class="card p-5">
          <h2 class="text-sm font-bold tracking-wide text-slate-900 uppercase">Eventos por categoría</h2>
          <p v-if="!stats.events.byCategory.length" class="mt-4 text-sm text-slate-500">Sin eventos todavía.</p>
          <ul v-else class="mt-4 space-y-2.5">
            <li v-for="c in stats.events.byCategory" :key="c.categoryId || c.name">
              <div class="flex items-center justify-between text-xs">
                <span class="font-semibold text-slate-700">{{ c.name }}</span>
                <span class="font-bold text-slate-900">{{ c.count }}</span>
              </div>
              <div class="mt-1 h-2 overflow-hidden rounded-full bg-slate-100">
                <div class="h-full rounded-full bg-indigo-500" :style="{ width: `${(c.count / maxCategory) * 100}%` }"></div>
              </div>
            </li>
          </ul>
        </section>

        <section class="card p-5">
          <h2 class="text-sm font-bold tracking-wide text-slate-900 uppercase">Comentarios recientes</h2>
          <p v-if="!stats.reviews.recent.length" class="mt-4 text-sm text-slate-500">Aún no hay comentarios.</p>
          <ul v-else class="mt-3 divide-y divide-slate-100">
            <li v-for="r in stats.reviews.recent" :key="r._id" class="py-2.5">
              <div class="flex items-center justify-between gap-2">
                <p class="truncate text-xs font-bold text-slate-900">{{ r.user?.name }} · {{ r.event?.title }}</p>
                <StarRating :model-value="r.rating" readonly size="sm" />
              </div>
              <p class="mt-0.5 line-clamp-2 text-xs text-slate-600">{{ r.comment }}</p>
            </li>
          </ul>

          <template v-if="stats.reviews.recentlyModerated.length">
            <h2 class="mt-5 flex items-center gap-1.5 text-sm font-bold tracking-wide text-slate-900 uppercase">
              <EyeOff class="h-4 w-4 text-amber-600" />
              Moderados recientemente
            </h2>
            <ul class="mt-2 divide-y divide-slate-100">
              <li v-for="r in stats.reviews.recentlyModerated" :key="r._id" class="py-2">
                <p class="truncate text-xs font-semibold text-slate-800">{{ r.user?.name }} · {{ r.event?.title }}</p>
                <p class="text-[11px] text-slate-500">
                  {{ formatDateTime(r.hiddenAt) }}<span v-if="r.moderationReason"> · {{ r.moderationReason }}</span>
                </p>
              </li>
            </ul>
          </template>
        </section>
      </div>
    </div>
  </div>
</template>
