<script setup>
// Vista del organizador (y admin, vía canManageEvents) con la tabla de sus
// propios eventos: crear, ver, editar, publicar, cancelar y eliminar.
// Cancelar/eliminar usan diálogos nativos del navegador (window.prompt/confirm).
import { onMounted, reactive, ref } from 'vue';
import {
  Plus,
  Eye,
  Pencil,
  Send,
  Ban,
  Trash2,
  Loader2,
  CalendarPlus,
  Search,
} from '@lucide/vue';
import PaginationBar from '@/components/ui/PaginationBar.vue';
import { api, getErrorMessage } from '@/services/api';
import { useToastStore } from '@/stores/toast.store';
import { formatDateTime, formatPrice, EVENT_STATUS_META } from '@/utils/formatters';

const toast = useToastStore();

const events = ref([]);
const pagination = ref(null);
const loading = ref(true);
const busyId = ref('');

const filters = reactive({
  status: '',
  search: '',
  page: 1,
});

// Trae los eventos del organizador autenticado (GET /events/mine), con
// filtro de estado/búsqueda y ordenados por fecha de creación descendente.
async function loadMine() {
  loading.value = true;
  try {
    const params = { page: filters.page, limit: 10, sortBy: 'createdAt', sortOrder: 'desc' };
    if (filters.status) params.status = filters.status;
    if (filters.search) params.search = filters.search;

    const { data } = await api.get('/events/mine', { params });
    events.value = data.data.items;
    pagination.value = data.data.pagination;
  } catch (err) {
    toast.error(getErrorMessage(err, 'No se pudieron cargar tus eventos'));
  } finally {
    loading.value = false;
  }
}

// Cambia el filtro de estado (pestaña Todos/Publicados/Borradores/Cancelados) y recarga.
function changeStatusTab(status) {
  filters.status = status;
  filters.page = 1;
  loadMine();
}

// Publica un evento en borrador (pasa a visible en la cartelera pública).
async function handlePublish(ev) {
  busyId.value = ev._id;
  try {
    await api.patch(`/events/${ev._id}/publish`);
    toast.success(`"${ev.title}" ahora está publicado`);
    await loadMine();
  } catch (err) {
    toast.error(getErrorMessage(err));
  } finally {
    busyId.value = '';
  }
}

// Cancela un evento publicado, pidiendo el motivo con un prompt nativo
// (cancelar el prompt, es decir reason === null, aborta la operación sin llamar al backend).
async function handleCancel(ev) {
  const reason = window.prompt(
    `¿Seguro que deseas cancelar "${ev.title}"?\nIndica el motivo (opcional):`,
    'Reprogramación del evento'
  );
  if (reason === null) return;

  busyId.value = ev._id;
  try {
    await api.patch(`/events/${ev._id}/cancel`, { reason });
    toast.info('Evento cancelado');
    await loadMine();
  } catch (err) {
    toast.error(getErrorMessage(err));
  } finally {
    busyId.value = '';
  }
}

// Elimina definitivamente un evento tras confirmación nativa (window.confirm).
// El botón solo se muestra cuando el evento no tiene reservaciones (reservedCount === 0).
async function handleDelete(ev) {
  if (!window.confirm(`¿Eliminar permanentemente "${ev.title}"? Esta acción no se puede deshacer.`)) {
    return;
  }
  busyId.value = ev._id;
  try {
    await api.delete(`/events/${ev._id}`);
    toast.success('Evento eliminado');
    await loadMine();
  } catch (err) {
    toast.error(getErrorMessage(err));
  } finally {
    busyId.value = '';
  }
}

onMounted(loadMine);

const tabs = [
  { value: '', label: 'Todos' },
  { value: 'published', label: 'Publicados' },
  { value: 'draft', label: 'Borradores' },
  { value: 'cancelled', label: 'Cancelados' },
];
</script>

<template>
  <div class="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
    <div class="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
      <div>
        <h1 class="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
          Gestión de mis eventos
        </h1>
        <p class="mt-1 text-sm text-slate-600">
          Crea eventos, sube portadas a la nube y controla su publicación y cupos.
        </p>
      </div>

      <RouterLink :to="{ name: 'organizer-event-new' }" class="btn-primary">
        <Plus class="h-4 w-4" />
        Nuevo evento
      </RouterLink>
    </div>

    <!-- Filtros -->
    <div class="mt-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
      <div class="inline-flex rounded-xl border border-slate-200 bg-white p-1">
        <button
          v-for="tab in tabs"
          :key="tab.value"
          type="button"
          class="rounded-lg px-3.5 py-1.5 text-xs font-semibold transition"
          :class="
            filters.status === tab.value
              ? 'bg-indigo-600 text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          "
          @click="changeStatusTab(tab.value)"
        >
          {{ tab.label }}
        </button>
      </div>

      <form class="relative w-full sm:w-72" @submit.prevent="loadMine">
        <Search class="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
        <input
          v-model.trim="filters.search"
          type="text"
          placeholder="Buscar en mis eventos..."
          class="input-field !py-2 !pl-9"
        />
      </form>
    </div>

    <div v-if="loading" class="flex justify-center py-20">
      <Loader2 class="h-8 w-8 animate-spin text-indigo-600" />
    </div>

    <div v-else-if="events.length === 0" class="card mt-6 flex flex-col items-center p-12 text-center">
      <CalendarPlus class="h-12 w-12 text-indigo-500" />
      <h2 class="mt-3 text-lg font-bold text-slate-900">Aún no tienes eventos en esta vista</h2>
      <p class="mt-1 text-sm text-slate-500">
        Comienza publicando tu primer evento con imagen, categoría y cupo máximo.
      </p>
      <RouterLink :to="{ name: 'organizer-event-new' }" class="btn-primary mt-5">
        <Plus class="h-4 w-4" />
        Crear mi primer evento
      </RouterLink>
    </div>

    <div v-else class="card mt-6 overflow-hidden">
      <div class="overflow-x-auto">
        <table class="min-w-full divide-y divide-slate-200 text-sm">
          <thead class="bg-slate-50 text-left text-xs font-bold tracking-wider text-slate-500 uppercase">
            <tr>
              <th class="px-5 py-3.5">Evento</th>
              <th class="px-4 py-3.5">Fecha</th>
              <th class="px-4 py-3.5">Ocupación</th>
              <th class="px-4 py-3.5">Precio</th>
              <th class="px-4 py-3.5">Estado</th>
              <th class="px-5 py-3.5 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 bg-white">
            <tr v-for="ev in events" :key="ev._id" class="hover:bg-slate-50/70">
              <td class="px-5 py-4">
                <div class="flex items-center gap-3">
                  <img
                    v-if="ev.imageUrl"
                    :src="ev.imageUrl"
                    :alt="ev.title"
                    class="h-11 w-16 rounded-lg object-cover"
                  />
                  <div
                    v-else
                    class="flex h-11 w-16 items-center justify-center rounded-lg bg-indigo-100 text-xs font-bold text-indigo-700"
                  >
                    Evento
                  </div>
                  <div>
                    <p class="font-bold text-slate-900">{{ ev.title }}</p>
                    <p class="text-xs text-slate-500">
                      {{ ev.category?.name }} · {{ ev.location }}
                    </p>
                  </div>
                </div>
              </td>

              <td class="px-4 py-4 whitespace-nowrap text-xs text-slate-600">
                {{ formatDateTime(ev.date) }}
              </td>

              <td class="px-4 py-4 whitespace-nowrap text-xs">
                <span class="font-semibold text-slate-900">
                  {{ ev.reservedCount }} / {{ ev.capacity }}
                </span>
                <span class="ml-1 text-slate-400">({{ ev.availableSpots }} libres)</span>
              </td>

              <td class="px-4 py-4 whitespace-nowrap text-xs font-semibold text-slate-800">
                {{ formatPrice(ev.price, ev.currency) }}
              </td>

              <td class="px-4 py-4 whitespace-nowrap">
                <span
                  class="rounded-lg px-2.5 py-1 text-xs font-bold"
                  :class="(EVENT_STATUS_META[ev.status] || EVENT_STATUS_META.draft).classes"
                >
                  {{ (EVENT_STATUS_META[ev.status] || EVENT_STATUS_META.draft).label }}
                </span>
              </td>

              <td class="px-5 py-4 whitespace-nowrap">
                <div class="flex items-center justify-end gap-1.5">
                  <RouterLink
                    :to="{ name: 'event-detail', params: { slug: ev.slug || ev._id } }"
                    class="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                    title="Ver página"
                  >
                    <Eye class="h-4 w-4" />
                  </RouterLink>

                  <RouterLink
                    v-if="ev.status !== 'cancelled'"
                    :to="{ name: 'organizer-event-edit', params: { id: ev._id } }"
                    class="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-indigo-600"
                    title="Editar"
                  >
                    <Pencil class="h-4 w-4" />
                  </RouterLink>

                  <button
                    v-if="ev.status === 'draft'"
                    type="button"
                    class="rounded-lg p-2 text-emerald-600 hover:bg-emerald-50"
                    title="Publicar evento"
                    :disabled="busyId === ev._id"
                    @click="handlePublish(ev)"
                  >
                    <Send class="h-4 w-4" />
                  </button>

                  <button
                    v-if="ev.status === 'published'"
                    type="button"
                    class="rounded-lg p-2 text-amber-600 hover:bg-amber-50"
                    title="Cancelar evento"
                    :disabled="busyId === ev._id"
                    @click="handleCancel(ev)"
                  >
                    <Ban class="h-4 w-4" />
                  </button>

                  <button
                    v-if="ev.reservedCount === 0"
                    type="button"
                    class="rounded-lg p-2 text-rose-600 hover:bg-rose-50"
                    title="Eliminar"
                    :disabled="busyId === ev._id"
                    @click="handleDelete(ev)"
                  >
                    <Trash2 class="h-4 w-4" />
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <PaginationBar
      v-if="pagination"
      :pagination="pagination"
      @change="(p) => { filters.page = p; loadMine(); }"
    />
  </div>
</template>
