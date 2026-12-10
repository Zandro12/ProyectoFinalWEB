<script setup>
// Vista pública de detalle de un evento (accedido por slug o id en la URL).
// Muestra la información completa, el widget de reservación/QR (ReservationBox)
// y las reseñas (EventReviews). El organizador dueño del evento (o un admin)
// ve además un botón para editarlo.
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  Calendar,
  MapPin,
  Users,
  ArrowLeft,
  Pencil,
  Globe,
  UserCircle2,
  Loader2,
  AlertTriangle,
  Star,
} from '@lucide/vue';
import ReservationBox from '@/components/reservations/ReservationBox.vue';
import EventReviews from '@/components/reviews/EventReviews.vue';
import StarRating from '@/components/ui/StarRating.vue';
import { api, getErrorMessage } from '@/services/api';
import { useAuthStore } from '@/stores/auth.store';
import {
  formatDateTime,
  formatPrice,
  hasEventStarted,
  EVENT_STATUS_META,
  MODALITY_LABELS,
} from '@/utils/formatters';

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();

const event = ref(null);
const loading = ref(true);
const errorMsg = ref('');
const reviewsReloadKey = ref(0);

// Un admin puede editar cualquier evento; un organizador solo el propio
// (compara su id contra el organizer del evento, que puede venir populado o como id plano).
const canEdit = computed(() => {
  if (!auth.isAuthenticated || !event.value) return false;
  if (auth.isAdmin) return true;
  const orgId = event.value.organizer?._id || event.value.organizer;
  return String(orgId) === String(auth.user._id);
});

// Color/etiqueta del badge de estado (publicado, cancelado, etc.), con fallback a "publicado".
const statusBadge = computed(
  () => EVENT_STATUS_META[event.value?.status] || EVENT_STATUS_META.published
);

// Carga inicial del evento (con spinner) a partir del slug/id en la ruta.
async function loadEvent() {
  try {
    const { data } = await api.get(`/events/${route.params.slug}`);
    event.value = data.data.event;
  } catch (err) {
    errorMsg.value = getErrorMessage(err, 'No se encontró el evento solicitado');
  } finally {
    loading.value = false;
  }
}

// Recarga silenciosa (sin spinner) para refrescar cupos y promedio tras reservar o calificar.
// También se recargan las reseñas: al reservar, el usuario ya puede calificar.
async function refreshEvent({ reloadReviews = false } = {}) {
  if (reloadReviews) reviewsReloadKey.value += 1;
  try {
    const { data } = await api.get(`/events/${route.params.slug}`);
    event.value = data.data.event;
  } catch {
    // se conserva la información ya mostrada
  }
}

onMounted(loadEvent);
</script>

<template>
  <div class="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
    <button
      type="button"
      class="mb-5 inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-indigo-600"
      @click="router.back()"
    >
      <ArrowLeft class="h-4 w-4" />
      Volver
    </button>

    <div v-if="loading" class="flex justify-center py-24">
      <Loader2 class="h-9 w-9 animate-spin text-indigo-600" />
    </div>

    <div v-else-if="errorMsg" class="card p-10 text-center">
      <AlertTriangle class="mx-auto h-10 w-10 text-rose-500" />
      <h1 class="mt-3 text-xl font-bold text-slate-900">{{ errorMsg }}</h1>
      <RouterLink :to="{ name: 'events' }" class="btn-primary mt-5">Ver otros eventos</RouterLink>
    </div>

    <div v-else-if="event" class="grid gap-8 lg:grid-cols-3">
      <!-- Columna principal -->
      <div class="space-y-6 lg:col-span-2">
        <div class="card overflow-hidden">
          <div class="aspect-16/9 w-full bg-slate-200">
            <img
              v-if="event.imageUrl"
              :src="event.imageUrl"
              :alt="event.title"
              class="h-full w-full object-cover"
            />
            <div
              v-else
              class="flex h-full w-full items-end p-8 text-white"
              :style="{
                background: `linear-gradient(135deg, ${event.category?.color || '#4f46e5'}, #0f172a)`,
              }"
            >
              <span class="text-sm font-bold tracking-wider uppercase opacity-85">
                {{ event.category?.name }}
              </span>
            </div>
          </div>

          <div class="p-6 sm:p-8">
            <div class="flex flex-wrap items-center gap-2">
              <span
                v-if="event.category?.name"
                class="rounded-lg bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700"
              >
                {{ event.category.name }}
              </span>
              <span class="rounded-lg px-3 py-1 text-xs font-bold" :class="statusBadge.classes">
                {{ statusBadge.label }}
              </span>
              <span class="rounded-lg bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                {{ MODALITY_LABELS[event.modality] || event.modality }}
              </span>
            </div>

            <h1 class="mt-4 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
              {{ event.title }}
            </h1>

            <a
              v-if="event.ratingsCount > 0"
              href="#reviews-title"
              class="mt-2 inline-flex items-center gap-2 text-sm text-slate-600 hover:text-indigo-600"
            >
              <StarRating :model-value="event.averageRating" readonly size="sm" />
              <span class="font-bold text-slate-900">{{ event.averageRating.toFixed(1) }}</span>
              <span>({{ event.ratingsCount }} {{ event.ratingsCount === 1 ? 'calificación' : 'calificaciones' }})</span>
            </a>
            <p v-else class="mt-2 inline-flex items-center gap-1.5 text-xs text-slate-400">
              <Star class="h-3.5 w-3.5" />
              Aún sin calificaciones
            </p>

            <div
              v-if="event.status === 'cancelled'"
              class="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
            >
              <strong>Evento cancelado:</strong> {{ event.cancelReason || 'Cancelado por el organizador.' }}
            </div>

            <div class="mt-6 border-t border-slate-100 pt-6">
              <h2 class="text-sm font-bold tracking-wide text-slate-900 uppercase">
                Acerca de este evento
              </h2>
              <p class="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-700">
                {{ event.description }}
              </p>
            </div>
          </div>
        </div>

        <!-- Organizador -->
        <div v-if="event.organizer" class="card flex items-center justify-between gap-4 p-5">
          <div class="flex items-center gap-3.5">
            <UserCircle2 class="h-10 w-10 text-indigo-600" />
            <div>
              <p class="text-xs font-medium text-slate-500">Organizado por</p>
              <p class="text-sm font-bold text-slate-900">{{ event.organizer.name }}</p>
            </div>
          </div>

          <RouterLink
            v-if="canEdit && event.status !== 'cancelled'"
            :to="{ name: 'organizer-event-edit', params: { id: event._id } }"
            class="btn-secondary !py-2"
          >
            <Pencil class="h-4 w-4" />
            Editar evento
          </RouterLink>
        </div>

        <!-- Comentarios y calificaciones -->
        <EventReviews :event-id="event._id" :reload-key="reviewsReloadKey" @changed="refreshEvent()" />
      </div>

      <!-- Tarjeta lateral de información y cupos -->
      <aside class="space-y-5">
        <div class="card sticky top-24 space-y-5 p-6">
          <div>
            <p class="text-xs font-semibold tracking-wider text-slate-400 uppercase">Entrada</p>
            <p class="mt-1 text-3xl font-extrabold text-slate-900">
              {{ formatPrice(event.price, event.currency) }}
            </p>
          </div>

          <div class="space-y-3 border-y border-slate-100 py-4 text-sm text-slate-700">
            <div class="flex items-start gap-3">
              <Calendar class="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
              <div>
                <p class="font-semibold text-slate-900">Fecha y hora</p>
                <p class="text-xs text-slate-600">{{ formatDateTime(event.date) }}</p>
                <p v-if="event.endDate" class="text-xs text-slate-500">
                  Finaliza: {{ formatDateTime(event.endDate) }}
                </p>
              </div>
            </div>

            <div class="flex items-start gap-3">
              <MapPin class="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
              <div>
                <p class="font-semibold text-slate-900">Ubicación</p>
                <p class="text-xs text-slate-600">{{ event.location }}</p>
              </div>
            </div>

            <div class="flex items-start gap-3">
              <Globe class="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
              <div>
                <p class="font-semibold text-slate-900">Modalidad</p>
                <p class="text-xs text-slate-600">{{ MODALITY_LABELS[event.modality] }}</p>
              </div>
            </div>
          </div>

          <!-- Disponibilidad -->
          <div>
            <div class="flex items-center justify-between text-xs font-semibold">
              <span class="inline-flex items-center gap-1.5 text-slate-700">
                <Users class="h-4 w-4 text-indigo-600" />
                Disponibilidad
              </span>
              <span class="text-slate-900">{{ event.availableSpots }} / {{ event.capacity }}</span>
            </div>
            <div class="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                class="h-full rounded-full bg-indigo-600 transition-all"
                :style="{ width: `${event.occupancyRate || 0}%` }"
              ></div>
            </div>
            <p class="mt-1.5 text-xs text-slate-500">{{ event.occupancyRate || 0 }}% de ocupación</p>
          </div>

          <!-- Reservación: cadena de reglas de negocio que determina si se
               muestra el formulario de reserva (ReservationBox) o el motivo
               por el que no está disponible (sesión, estado, fecha, rol o cupo). -->
          <div v-if="!auth.isAuthenticated">
            <RouterLink
              :to="{ name: 'login', query: { redirect: route.fullPath } }"
              class="btn-primary w-full"
            >
              Inicia sesión para reservar
            </RouterLink>
          </div>
          <div
            v-else-if="event.status !== 'published'"
            class="rounded-xl bg-slate-100 p-3 text-center text-xs font-semibold text-slate-600"
          >
            Este evento no admite reservaciones en estado {{ statusBadge.label.toLowerCase() }}.
          </div>
          <div
            v-else-if="hasEventStarted(event.date)"
            class="rounded-xl bg-slate-100 p-3 text-center text-xs font-semibold text-slate-600"
          >
            Este evento ya inició: las reservaciones están cerradas.
          </div>
          <div
            v-else-if="!auth.isAttendee"
            class="rounded-xl bg-slate-100 p-3 text-center text-xs font-semibold text-slate-600"
          >
            Solo las cuentas de asistente pueden reservar espacios.
          </div>
          <div
            v-else-if="event.availableSpots === 0"
            class="rounded-xl bg-rose-50 p-3 text-center text-xs font-semibold text-rose-700"
          >
            Cupos agotados
          </div>
          <div v-else id="reservation-slot">
            <ReservationBox :event="event" @reserved="refreshEvent({ reloadReviews: true })" />
          </div>
        </div>
      </aside>
    </div>
  </div>
</template>
