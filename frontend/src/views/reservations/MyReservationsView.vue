<script setup>
// Vista del asistente (rol 'attendee') con su historial de reservaciones.
// Desde aquí se descargan/consultan las entradas QR de cada reservación
// (TicketsModal) y se puede cancelar una reservación antes de que el evento inicie.
import { onMounted, reactive, ref } from 'vue';
import { Calendar, MapPin, QrCode, Loader2, Ban, CalendarX } from '@lucide/vue';
import PaginationBar from '@/components/ui/PaginationBar.vue';
import ConfirmModal from '@/components/ui/ConfirmModal.vue';
import TicketsModal from '@/components/reservations/TicketsModal.vue';
import { api, getErrorMessage } from '@/services/api';
import { useToastStore } from '@/stores/toast.store';
import {
  formatDateTime,
  formatMoney,
  hasEventStarted,
  RESERVATION_STATUS_META,
} from '@/utils/formatters';

const toast = useToastStore();

const reservations = ref([]);
const pagination = ref(null);
const loading = ref(true);
const filters = reactive({ status: '', page: 1 });

const TABS = [
  { value: '', label: 'Todas' },
  { value: 'confirmed', label: 'Confirmadas' },
  { value: 'cancelled', label: 'Canceladas' },
];

// Entradas con QR
const ticketsFor = ref(null);
const tickets = ref([]);
const loadingTickets = ref(false);

// Cancelación
const toCancel = ref(null);
const cancelling = ref(false);

// Trae las reservaciones del usuario autenticado (GET /reservations/mine), paginadas y
// opcionalmente filtradas por estado según la pestaña activa.
async function load() {
  loading.value = true;
  try {
    const params = { page: filters.page, limit: 6 };
    if (filters.status) params.status = filters.status;
    const { data } = await api.get('/reservations/mine', { params });
    reservations.value = data.data.items;
    pagination.value = data.data.pagination;
  } catch (err) {
    toast.error(getErrorMessage(err, 'No se pudieron cargar tus reservaciones'));
  } finally {
    loading.value = false;
  }
}

// Cambia el filtro de estado (pestaña "Todas/Confirmadas/Canceladas") y recarga.
function changeTab(status) {
  filters.status = status;
  filters.page = 1;
  load();
}

// Carga las entradas (una por cupo/asiento) de una reservación y las muestra
// en TicketsModal con su respectivo código QR (cada ticket tiene un UUID único).
async function openTickets(reservation) {
  ticketsFor.value = reservation;
  tickets.value = [];
  loadingTickets.value = true;
  try {
    const { data } = await api.get('/tickets/mine', {
      params: { reservation: reservation._id, limit: 50 },
    });
    tickets.value = [...data.data.items].sort((a, b) => a.seat - b.seat);
  } catch (err) {
    toast.error(getErrorMessage(err, 'No se pudieron cargar las entradas'));
    ticketsFor.value = null;
  } finally {
    loadingTickets.value = false;
  }
}

// Solo se puede cancelar una reservación confirmada cuyo evento todavía no haya iniciado.
function canCancel(reservation) {
  return reservation.status === 'confirmed' && !hasEventStarted(reservation.event?.date);
}

// Confirma la cancelación (tras el ConfirmModal) vía PATCH /reservations/:id/cancel;
// el backend libera los cupos ocupados y anula las entradas QR asociadas.
async function confirmCancel() {
  cancelling.value = true;
  try {
    await api.patch(`/reservations/${toCancel.value._id}/cancel`);
    toast.success('Reservación cancelada. Los espacios fueron liberados.');
    toCancel.value = null;
    await load();
  } catch (err) {
    toast.error(getErrorMessage(err));
    toCancel.value = null;
    await load();
  } finally {
    cancelling.value = false;
  }
}

onMounted(load);
</script>

<template>
  <div class="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 class="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
          Mis reservaciones y entradas
        </h1>
        <p class="mt-1 text-sm text-slate-600">
          Consulta tu historial, descarga tus entradas con código QR o cancela una reservación.
        </p>
      </div>
      <RouterLink :to="{ name: 'events' }" class="btn-secondary">
        <Calendar class="h-4 w-4" />
        Explorar eventos
      </RouterLink>
    </div>

    <!-- Pestañas de estado -->
    <div class="mt-6 inline-flex rounded-xl border border-slate-200 bg-white p-1">
      <button
        v-for="tab in TABS"
        :key="tab.value"
        type="button"
        class="rounded-lg px-4 py-2 text-sm font-semibold transition"
        :class="filters.status === tab.value ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'"
        @click="changeTab(tab.value)"
      >
        {{ tab.label }}
      </button>
    </div>

    <div v-if="loading" class="flex justify-center py-24">
      <Loader2 class="h-9 w-9 animate-spin text-indigo-600" />
    </div>

    <div v-else-if="!reservations.length" class="card mt-6 p-12 text-center">
      <CalendarX class="mx-auto h-10 w-10 text-slate-400" />
      <h2 class="mt-3 text-lg font-bold text-slate-900">Aún no tienes reservaciones</h2>
      <p class="mt-1 text-sm text-slate-600">Cuando reserves un evento, aparecerá aquí con sus entradas.</p>
      <RouterLink :to="{ name: 'events' }" class="btn-primary mt-5">Ver eventos disponibles</RouterLink>
    </div>

    <ul v-else class="mt-6 space-y-4">
      <li v-for="r in reservations" :key="r._id" class="card p-5">
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div class="min-w-0">
            <RouterLink
              v-if="r.event?.slug"
              :to="{ name: 'event-detail', params: { slug: r.event.slug } }"
              class="text-base font-extrabold text-slate-900 hover:text-indigo-600"
            >
              {{ r.event.title }}
            </RouterLink>
            <p v-else class="text-base font-extrabold text-slate-900">{{ r.event?.title || 'Evento' }}</p>

            <div class="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
              <span class="inline-flex items-center gap-1.5">
                <Calendar class="h-3.5 w-3.5 text-indigo-600" />
                {{ formatDateTime(r.event?.date) }}
              </span>
              <span class="inline-flex items-center gap-1.5">
                <MapPin class="h-3.5 w-3.5 text-indigo-600" />
                {{ r.event?.location }}
              </span>
            </div>
          </div>

          <span
            class="rounded-lg px-3 py-1 text-xs font-bold"
            :class="(RESERVATION_STATUS_META[r.status] || RESERVATION_STATUS_META.confirmed).classes"
          >
            {{ (RESERVATION_STATUS_META[r.status] || {}).label || r.status }}
          </span>
        </div>

        <dl class="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 text-sm sm:grid-cols-4">
          <div>
            <dt class="text-xs font-semibold text-slate-400 uppercase">Código</dt>
            <dd class="mt-0.5 font-mono text-xs font-bold text-slate-900">{{ r.code }}</dd>
          </div>
          <div>
            <dt class="text-xs font-semibold text-slate-400 uppercase">Espacios</dt>
            <dd class="mt-0.5 font-bold text-slate-900">{{ r.quantity }}</dd>
          </div>
          <div>
            <dt class="text-xs font-semibold text-slate-400 uppercase">Total</dt>
            <dd class="mt-0.5 font-bold text-slate-900">
              {{ r.totalPrice > 0 ? formatMoney(r.totalPrice, r.currency) : 'Gratis' }}
            </dd>
          </div>
          <div>
            <dt class="text-xs font-semibold text-slate-400 uppercase">
              {{ r.status === 'cancelled' ? 'Cancelada' : 'Reservada' }}
            </dt>
            <dd class="mt-0.5 text-xs text-slate-700">
              {{ formatDateTime(r.status === 'cancelled' ? r.cancelledAt : r.createdAt, { includeTime: false }) }}
            </dd>
          </div>
        </dl>

        <div class="mt-4 flex flex-wrap items-center gap-2">
          <button type="button" class="btn-primary !py-2" @click="openTickets(r)">
            <QrCode class="h-4 w-4" />
            Ver entradas QR
          </button>

          <button
            v-if="r.status === 'confirmed'"
            type="button"
            class="btn-secondary !py-2 !text-rose-700"
            :disabled="!canCancel(r)"
            :title="canCancel(r) ? '' : 'No se puede cancelar una vez que el evento inició'"
            @click="toCancel = r"
          >
            <Ban class="h-4 w-4" />
            Cancelar reservación
          </button>
          <span v-if="r.status === 'confirmed' && !canCancel(r)" class="text-xs text-slate-500">
            El evento ya inició: la reservación no se puede cancelar.
          </span>
        </div>
      </li>
    </ul>

    <PaginationBar
      v-if="pagination"
      :pagination="pagination"
      @change="
        (p) => {
          filters.page = p;
          load();
        }
      "
    />

    <TicketsModal
      v-if="ticketsFor"
      :reservation="ticketsFor"
      :tickets="tickets"
      :loading="loadingTickets"
      @close="ticketsFor = null"
    />

    <ConfirmModal
      v-if="toCancel"
      title="¿Cancelar esta reservación?"
      :message="`Se cancelará tu reservación de ${toCancel.quantity} ${toCancel.quantity === 1 ? 'espacio' : 'espacios'} para «${toCancel.event?.title}». Tus entradas QR dejarán de ser válidas y los espacios quedarán disponibles para otras personas.`"
      confirm-text="Sí, cancelar"
      cancel-text="Mantener reservación"
      :loading="cancelling"
      @confirm="confirmCancel"
      @cancel="toCancel = null"
    />
  </div>
</template>
