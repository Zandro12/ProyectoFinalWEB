<script setup>
// Vista pública de cartelera de eventos (home del catálogo). Permite
// filtrar/ordenar/paginar y sincroniza los filtros con la query string de la
// URL para que la búsqueda sea compartible y sobreviva a recargas de página.
import { onMounted, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { Search, SlidersHorizontal, RotateCcw, Loader2, CalendarX } from '@lucide/vue';
import EventCard from '@/components/events/EventCard.vue';
import PaginationBar from '@/components/ui/PaginationBar.vue';
import { api, getErrorMessage } from '@/services/api';
import { useToastStore } from '@/stores/toast.store';

const route = useRoute();
const router = useRouter();
const toast = useToastStore();

const categories = ref([]);
const events = ref([]);
const pagination = ref(null);
const loading = ref(false);

// Estado de filtros inicializado desde la query string actual, para que al
// llegar por un link compartido o al recargar la página se respete la búsqueda.
const filters = reactive({
  search: String(route.query.search || ''),
  category: String(route.query.category || ''),
  location: String(route.query.location || ''),
  dateFrom: String(route.query.dateFrom || ''),
  dateTo: String(route.query.dateTo || ''),
  isFree: route.query.isFree === 'true',
  onlyAvailable: route.query.onlyAvailable === 'true',
  sortBy: String(route.query.sortBy || 'date'),
  sortOrder: String(route.query.sortOrder || 'asc'),
  page: Number(route.query.page) || 1,
});

// Carga las categorías para poblar el <select> de filtro.
async function loadCategories() {
  try {
    const { data } = await api.get('/categories', { params: { limit: 100 } });
    categories.value = data.data.items;
  } catch {
    // silencioso
  }
}

// Construye los query params a partir de los filtros activos y consulta
// GET /events paginado (solo incluye en la petición los filtros con valor).
async function fetchEvents() {
  loading.value = true;
  try {
    const params = {
      page: filters.page,
      limit: 9,
      sortBy: filters.sortBy,
      sortOrder: filters.sortOrder,
    };
    if (filters.search) params.search = filters.search;
    if (filters.category) params.category = filters.category;
    if (filters.location) params.location = filters.location;
    if (filters.dateFrom) params.dateFrom = new Date(filters.dateFrom).toISOString();
    if (filters.dateTo) params.dateTo = new Date(`${filters.dateTo}T23:59:59`).toISOString();
    if (filters.isFree) params.isFree = 'true';
    if (filters.onlyAvailable) params.onlyAvailable = 'true';

    const { data } = await api.get('/events', { params });
    events.value = data.data.items;
    pagination.value = data.data.pagination;
  } catch (err) {
    toast.error(getErrorMessage(err, 'No se pudieron cargar los eventos'));
  } finally {
    loading.value = false;
  }
}

// Refleja los filtros activos en la URL (router.replace, sin ensuciar el
// historial de navegación) y vuelve a pedir los eventos al backend.
function applyFilters(resetPage = true) {
  if (resetPage) filters.page = 1;
  const query = {};
  if (filters.search) query.search = filters.search;
  if (filters.category) query.category = filters.category;
  if (filters.location) query.location = filters.location;
  if (filters.dateFrom) query.dateFrom = filters.dateFrom;
  if (filters.dateTo) query.dateTo = filters.dateTo;
  if (filters.isFree) query.isFree = 'true';
  if (filters.onlyAvailable) query.onlyAvailable = 'true';
  if (filters.sortBy !== 'date') query.sortBy = filters.sortBy;
  if (filters.sortOrder !== 'asc') query.sortOrder = filters.sortOrder;
  if (filters.page > 1) query.page = String(filters.page);

  router.replace({ name: 'events', query });
  fetchEvents();
}

// Vuelve todos los filtros a su valor por defecto y recarga la cartelera completa.
function resetFilters() {
  filters.search = '';
  filters.category = '';
  filters.location = '';
  filters.dateFrom = '';
  filters.dateTo = '';
  filters.isFree = false;
  filters.onlyAvailable = false;
  filters.sortBy = 'date';
  filters.sortOrder = 'asc';
  filters.page = 1;
  applyFilters(false);
}

// Manejador para el cambio de página disparado por PaginationBar.
function handlePageChange(nextPage) {
  filters.page = nextPage;
  applyFilters(false);
}

// Reacciona cuando la categoría cambia por fuera de este formulario
// (ej. al navegar desde las "Categorías rápidas" del Home con un query distinto).
watch(
  () => route.query.category,
  (newCat) => {
    if (newCat !== undefined && newCat !== filters.category) {
      filters.category = String(newCat || '');
      filters.page = 1;
      fetchEvents();
    }
  }
);

onMounted(async () => {
  await Promise.all([loadCategories(), fetchEvents()]);
});
</script>

<template>
  <div class="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
    <div class="mb-6">
      <h1 class="text-3xl font-extrabold tracking-tight text-slate-900">Explorar eventos</h1>
      <p class="mt-1 text-sm text-slate-600">
        Busca por palabra clave, categoría, ubicación, rango de fechas o disponibilidad.
      </p>
    </div>

    <!-- Barra de búsqueda y filtros -->
    <form class="card mb-8 space-y-4 p-5" @submit.prevent="applyFilters(true)">
      <div class="grid gap-3 md:grid-cols-4">
        <div class="relative md:col-span-2">
          <Search class="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-slate-400" />
          <input
            v-model.trim="filters.search"
            type="text"
            placeholder="Buscar concierto, taller, conferencia..."
            class="input-field !pl-10"
          />
        </div>

        <div>
          <select v-model="filters.category" class="input-field" @change="applyFilters(true)">
            <option value="">Todas las categorías</option>
            <option v-for="cat in categories" :key="cat._id" :value="cat.slug">
              {{ cat.name }}
            </option>
          </select>
        </div>

        <div>
          <input
            v-model.trim="filters.location"
            type="text"
            placeholder="Ubicación (ej. San José)"
            class="input-field"
          />
        </div>
      </div>

      <div class="grid items-end gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2 lg:grid-cols-5">
        <div>
          <label class="mb-1 block text-xs font-medium text-slate-500">Desde</label>
          <input v-model="filters.dateFrom" type="date" class="input-field !py-2" />
        </div>

        <div>
          <label class="mb-1 block text-xs font-medium text-slate-500">Hasta</label>
          <input v-model="filters.dateTo" type="date" class="input-field !py-2" />
        </div>

        <div>
          <label class="mb-1 block text-xs font-medium text-slate-500">Ordenar por</label>
          <select v-model="filters.sortBy" class="input-field !py-2" @change="applyFilters(true)">
            <option value="date">Fecha más próxima</option>
            <option value="price">Precio</option>
            <option value="availableSpots">Cupos disponibles</option>
            <option value="createdAt">Más recientes</option>
          </select>
        </div>

        <div class="flex flex-col gap-2 pb-1 text-xs font-medium text-slate-700">
          <label class="inline-flex cursor-pointer items-center gap-2">
            <input
              v-model="filters.isFree"
              type="checkbox"
              class="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              @change="applyFilters(true)"
            />
            Solo eventos gratuitos
          </label>
          <label class="inline-flex cursor-pointer items-center gap-2">
            <input
              v-model="filters.onlyAvailable"
              type="checkbox"
              class="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              @change="applyFilters(true)"
            />
            Con cupos disponibles
          </label>
        </div>

        <div class="flex gap-2">
          <button type="submit" class="btn-primary flex-1 !py-2">
            <SlidersHorizontal class="h-4 w-4" />
            Filtrar
          </button>
          <button type="button" class="btn-secondary !px-3 !py-2" title="Limpiar filtros" @click="resetFilters">
            <RotateCcw class="h-4 w-4" />
          </button>
        </div>
      </div>
    </form>

    <!-- Estado de carga -->
    <div v-if="loading" class="flex flex-col items-center justify-center py-20 text-slate-500">
      <Loader2 class="h-8 w-8 animate-spin text-indigo-600" />
      <p class="mt-2 text-sm">Buscando eventos...</p>
    </div>

    <!-- Sin resultados -->
    <div v-else-if="events.length === 0" class="card flex flex-col items-center p-12 text-center">
      <CalendarX class="h-12 w-12 text-slate-400" />
      <h2 class="mt-3 text-lg font-bold text-slate-900">No encontramos eventos con esos filtros</h2>
      <p class="mt-1 text-sm text-slate-500">Prueba ajustando tu búsqueda o restableciendo los filtros.</p>
      <button type="button" class="btn-secondary mt-5" @click="resetFilters">Mostrar todos</button>
    </div>

    <!-- Cuadrícula de eventos -->
    <template v-else>
      <div class="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        <EventCard v-for="ev in events" :key="ev._id" :event="ev" />
      </div>

      <PaginationBar v-if="pagination" :pagination="pagination" @change="handlePageChange" />
    </template>
  </div>
</template>
