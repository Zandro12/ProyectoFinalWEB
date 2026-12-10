<script setup>
// Pestaña del Panel de Administrador con vista global (de toda la plataforma,
// no solo de un organizador) de eventos y de reservaciones, cada una con sus
// propios filtros y paginación.
import { onMounted, reactive, ref } from 'vue';
import { Search, Loader2, CalendarDays, Ticket } from '@lucide/vue';
import PaginationBar from '@/components/ui/PaginationBar.vue';
import { api, getErrorMessage } from '@/services/api';
import { useToastStore } from '@/stores/toast.store';
import {
  EVENT_STATUS_META,
  RESERVATION_STATUS_META,
  formatDateTime,
  formatMoney,
} from '@/utils/formatters';

const toast = useToastStore();
const view = ref('events'); // events | reservations

// --- Eventos ---
const events = ref([]);
const eventsPagination = ref(null);
const loadingEvents = ref(false);
const categories = ref([]);
const eventFilters = reactive({ search: '', status: '', category: '', from: '', to: '', page: 1 });

/** Carga una página de eventos (de todos los organizadores) según los filtros activos. */
async function loadEvents() {
  loadingEvents.value = true;
  try {
    const params = { page: eventFilters.page, limit: 10 };
    ['search', 'status', 'category', 'from', 'to'].forEach((k) => {
      if (eventFilters[k]) params[k] = eventFilters[k];
    });
    const { data } = await api.get('/dashboard/admin/events', { params });
    events.value = data.data.items;
    eventsPagination.value = data.data.pagination;
  } catch (err) {
    toast.error(getErrorMessage(err, 'No se pudieron cargar los eventos'));
  } finally {
    loadingEvents.value = false;
  }
}

/** Carga categorías (incluidas las inactivas) para alimentar el filtro de categoría. */
async function loadCategories() {
  try {
    const { data } = await api.get('/categories', { params: { includeInactive: 'true', limit: 100 } });
    categories.value = data.data.items;
  } catch {
    categories.value = [];
  }
}

// --- Reservaciones ---
const reservations = ref([]);
const reservationsPagination = ref(null);
const loadingReservations = ref(false);
const reservationFilters = reactive({ search: '', status: '', from: '', to: '', page: 1 });

/** Carga una página de reservaciones (de todos los eventos) según los filtros activos. */
async function loadReservations() {
  loadingReservations.value = true;
  try {
    const params = { page: reservationFilters.page, limit: 10 };
    ['search', 'status', 'from', 'to'].forEach((k) => {
      if (reservationFilters[k]) params[k] = reservationFilters[k];
    });
    const { data } = await api.get('/dashboard/admin/reservations', { params });
    reservations.value = data.data.items;
    reservationsPagination.value = data.data.pagination;
  } catch (err) {
    toast.error(getErrorMessage(err, 'No se pudieron cargar las reservaciones'));
  } finally {
    loadingReservations.value = false;
  }
}

// Reinicia a la página 1 y vuelve a cargar con los filtros de eventos actuales.
function searchEvents() {
  eventFilters.page = 1;
  loadEvents();
}
// Reinicia a la página 1 y vuelve a cargar con los filtros de reservaciones actuales.
function searchReservations() {
  reservationFilters.page = 1;
  loadReservations();
}

// Cambia entre la sub-vista de eventos y la de reservaciones, cargando
// las reservaciones solo la primera vez que se visita esa pestaña (lazy load).
function switchView(next) {
  view.value = next;
  if (next === 'reservations' && !reservations.value.length) loadReservations();
}

onMounted(() => {
  loadEvents();
  loadCategories();
});
</script>

<template>
  <div class="mt-6 space-y-5">
    <div class="inline-flex rounded-xl border border-slate-200 bg-white p-1">
      <button
        type="button"
        class="inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition"
        :class="view === 'events' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'"
        @click="switchView('events')"
      >
        <CalendarDays class="h-4 w-4" />
        Todos los eventos
      </button>
      <button
        type="button"
        class="inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition"
        :class="view === 'reservations' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'"
        @click="switchView('reservations')"
      >
        <Ticket class="h-4 w-4" />
        Todas las reservaciones
      </button>
    </div>

    <!-- EVENTOS -->
    <template v-if="view === 'events'">
      <form class="card grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-6" @submit.prevent="searchEvents">
        <div class="relative lg:col-span-2">
          <Search class="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-slate-400" />
          <input v-model.trim="eventFilters.search" type="text" placeholder="Buscar por título..." class="input-field !pl-10" />
        </div>
        <select v-model="eventFilters.status" class="input-field" aria-label="Estado" @change="searchEvents">
          <option value="">Todos los estados</option>
          <option v-for="(meta, key) in EVENT_STATUS_META" :key="key" :value="key">{{ meta.label }}</option>
        </select>
        <select v-model="eventFilters.category" class="input-field" aria-label="Categoría" @change="searchEvents">
          <option value="">Todas las categorías</option>
          <option v-for="c in categories" :key="c._id" :value="c._id">{{ c.name }}</option>
        </select>
        <input v-model="eventFilters.from" type="date" class="input-field" aria-label="Desde" @change="searchEvents" />
        <input v-model="eventFilters.to" type="date" class="input-field" aria-label="Hasta" @change="searchEvents" />
      </form>

      <div class="card overflow-hidden">
        <div v-if="loadingEvents" class="flex justify-center py-16"><Loader2 class="h-7 w-7 animate-spin text-indigo-600" /></div>
        <p v-else-if="!events.length" class="py-12 text-center text-sm text-slate-500">No hay eventos con esos filtros.</p>
        <div v-else class="overflow-x-auto">
          <table class="min-w-full divide-y divide-slate-200 text-sm">
            <thead class="bg-slate-50 text-left text-xs font-bold tracking-wider text-slate-500 uppercase">
              <tr>
                <th class="px-5 py-3.5">Evento</th>
                <th class="px-4 py-3.5">Organizador</th>
                <th class="px-4 py-3.5">Estado</th>
                <th class="px-4 py-3.5">Ocupación</th>
                <th class="px-4 py-3.5 text-right">Reservas</th>
                <th class="px-5 py-3.5 text-right">Ingresos</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 bg-white">
              <tr v-for="e in events" :key="e._id" class="hover:bg-slate-50">
                <td class="px-5 py-3">
                  <RouterLink :to="{ name: 'event-detail', params: { slug: e.slug } }" class="font-bold text-slate-900 hover:text-indigo-600">
                    {{ e.title }}
                  </RouterLink>
                  <p class="text-xs text-slate-500">{{ formatDateTime(e.date) }} · {{ e.category?.name }}</p>
                </td>
                <td class="px-4 py-3 text-xs text-slate-600">
                  {{ e.organizer?.name }}
                  <p class="text-slate-400">{{ e.organizer?.email }}</p>
                </td>
                <td class="px-4 py-3">
                  <span class="rounded-lg px-2.5 py-0.5 text-xs font-bold" :class="(EVENT_STATUS_META[e.status] || {}).classes">
                    {{ (EVENT_STATUS_META[e.status] || {}).label || e.status }}
                  </span>
                </td>
                <td class="min-w-40 px-4 py-3">
                  <div class="flex items-center gap-2">
                    <div class="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                      <div class="h-full rounded-full bg-indigo-600" :style="{ width: `${e.occupancyPercent}%` }"></div>
                    </div>
                    <span class="w-11 text-right text-xs font-bold text-slate-700">{{ e.occupancyPercent }}%</span>
                  </div>
                  <p class="text-[11px] text-slate-500">{{ e.reservedSpots }} de {{ e.capacity }}</p>
                </td>
                <td class="px-4 py-3 text-right font-semibold text-slate-800">{{ e.confirmedReservations }}</td>
                <td class="px-5 py-3 text-right font-semibold text-slate-800">{{ formatMoney(e.estimatedRevenue, e.currency) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
      <PaginationBar v-if="eventsPagination" :pagination="eventsPagination" @change="(p) => { eventFilters.page = p; loadEvents(); }" />
    </template>

    <!-- RESERVACIONES -->
    <template v-else>
      <form class="card grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4" @submit.prevent="searchReservations">
        <div class="relative">
          <Search class="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-slate-400" />
          <input v-model.trim="reservationFilters.search" type="text" placeholder="Código (RES-...)" class="input-field !pl-10 font-mono" />
        </div>
        <select v-model="reservationFilters.status" class="input-field" aria-label="Estado" @change="searchReservations">
          <option value="">Todos los estados</option>
          <option value="confirmed">Confirmadas</option>
          <option value="cancelled">Canceladas</option>
        </select>
        <input v-model="reservationFilters.from" type="date" class="input-field" aria-label="Desde" @change="searchReservations" />
        <input v-model="reservationFilters.to" type="date" class="input-field" aria-label="Hasta" @change="searchReservations" />
      </form>

      <div class="card overflow-hidden">
        <div v-if="loadingReservations" class="flex justify-center py-16"><Loader2 class="h-7 w-7 animate-spin text-indigo-600" /></div>
        <p v-else-if="!reservations.length" class="py-12 text-center text-sm text-slate-500">No hay reservaciones con esos filtros.</p>
        <div v-else class="overflow-x-auto">
          <table class="min-w-full divide-y divide-slate-200 text-sm">
            <thead class="bg-slate-50 text-left text-xs font-bold tracking-wider text-slate-500 uppercase">
              <tr>
                <th class="px-5 py-3.5">Código</th>
                <th class="px-4 py-3.5">Asistente</th>
                <th class="px-4 py-3.5">Evento</th>
                <th class="px-4 py-3.5 text-right">Espacios</th>
                <th class="px-4 py-3.5 text-right">Total</th>
                <th class="px-4 py-3.5">Estado</th>
                <th class="px-5 py-3.5">Creada</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 bg-white">
              <tr v-for="r in reservations" :key="r._id" class="hover:bg-slate-50">
                <td class="px-5 py-3 font-mono text-xs font-bold text-slate-900">{{ r.code }}</td>
                <td class="px-4 py-3">
                  <p class="font-semibold text-slate-900">{{ r.user?.name }}</p>
                  <p class="text-xs text-slate-500">{{ r.user?.email }}</p>
                </td>
                <td class="px-4 py-3 text-xs text-slate-700">{{ r.event?.title }}</td>
                <td class="px-4 py-3 text-right font-semibold">{{ r.quantity }}</td>
                <td class="px-4 py-3 text-right font-semibold">{{ formatMoney(r.totalPrice, r.currency) }}</td>
                <td class="px-4 py-3">
                  <span class="rounded-lg px-2.5 py-0.5 text-xs font-bold" :class="(RESERVATION_STATUS_META[r.status] || {}).classes">
                    {{ (RESERVATION_STATUS_META[r.status] || {}).label || r.status }}
                  </span>
                </td>
                <td class="px-5 py-3 text-xs whitespace-nowrap text-slate-500">{{ formatDateTime(r.createdAt) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
      <PaginationBar
        v-if="reservationsPagination"
        :pagination="reservationsPagination"
        @change="(p) => { reservationFilters.page = p; loadReservations(); }"
      />
    </template>
  </div>
</template>
