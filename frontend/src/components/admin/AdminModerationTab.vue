<script setup>
// Pestaña del Panel de Administrador para moderar reseñas: listar/filtrar,
// ocultar (con motivo opcional, sin borrarlas) o eliminarlas definitivamente.
import { onMounted, reactive, ref } from 'vue';
import { Search, Loader2, Eye, EyeOff, Trash2 } from '@lucide/vue';
import StarRating from '@/components/ui/StarRating.vue';
import ConfirmModal from '@/components/ui/ConfirmModal.vue';
import PaginationBar from '@/components/ui/PaginationBar.vue';
import { api, getErrorMessage } from '@/services/api';
import { useToastStore } from '@/stores/toast.store';
import { formatDateTime } from '@/utils/formatters';

const toast = useToastStore();

const reviews = ref([]);
const pagination = ref(null);
const loading = ref(true);
const filters = reactive({ status: 'all', rating: '', search: '', page: 1 });

const hiding = ref(null); // reseña que se va a ocultar
const reason = ref('');
const deleting = ref(null);
const busy = ref(false);

/** Carga una página de reseñas (de cualquier evento) según los filtros de moderación. */
async function load() {
  loading.value = true;
  try {
    const params = { page: filters.page, limit: 10, status: filters.status };
    if (filters.rating) params.rating = filters.rating;
    if (filters.search) params.search = filters.search;
    const { data } = await api.get('/reviews/moderation', { params });
    reviews.value = data.data.items;
    pagination.value = data.data.pagination;
  } catch (err) {
    toast.error(getErrorMessage(err, 'No se pudieron cargar las reseñas'));
  } finally {
    loading.value = false;
  }
}

// Reinicia a la página 1 y vuelve a cargar con los filtros actuales.
function search() {
  filters.page = 1;
  load();
}

/**
 * Cambia la visibilidad de una reseña (ocultar/mostrar) sin eliminarla.
 * Una reseña oculta no se muestra públicamente ni cuenta para el promedio del evento.
 */
async function setHidden(review, isHidden, why = '') {
  busy.value = true;
  try {
    await api.patch(`/reviews/${review._id}/moderation`, { isHidden, reason: why || undefined });
    toast.success(isHidden ? 'Reseña ocultada' : 'Reseña visible nuevamente');
    hiding.value = null;
    reason.value = '';
    await load();
  } catch (err) {
    toast.error(getErrorMessage(err));
  } finally {
    busy.value = false;
  }
}

/** Elimina de forma permanente la reseña marcada en `deleting` (recalcula el promedio del evento en backend). */
async function confirmDelete() {
  busy.value = true;
  try {
    await api.delete(`/reviews/${deleting.value._id}`);
    toast.success('Reseña eliminada');
    deleting.value = null;
    await load();
  } catch (err) {
    toast.error(getErrorMessage(err));
  } finally {
    busy.value = false;
  }
}

onMounted(load);
</script>

<template>
  <div class="mt-6 space-y-5">
    <form class="card grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4" @submit.prevent="search">
      <div class="relative lg:col-span-2">
        <Search class="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-slate-400" />
        <input v-model.trim="filters.search" type="text" placeholder="Buscar en los comentarios..." class="input-field !pl-10" />
      </div>
      <select v-model="filters.status" class="input-field" aria-label="Estado" @change="search">
        <option value="all">Todas</option>
        <option value="visible">Visibles</option>
        <option value="hidden">Ocultas</option>
      </select>
      <select v-model="filters.rating" class="input-field" aria-label="Calificación" @change="search">
        <option value="">Cualquier calificación</option>
        <option v-for="n in [5, 4, 3, 2, 1]" :key="n" :value="n">{{ n }} estrellas</option>
      </select>
    </form>

    <div class="card overflow-hidden">
      <div v-if="loading" class="flex justify-center py-16"><Loader2 class="h-7 w-7 animate-spin text-indigo-600" /></div>
      <p v-else-if="!reviews.length" class="py-12 text-center text-sm text-slate-500">No hay reseñas con esos filtros.</p>
      <ul v-else class="divide-y divide-slate-100">
        <li v-for="r in reviews" :key="r._id" class="p-5" :class="r.isHidden ? 'bg-amber-50/40' : ''">
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div class="min-w-0">
              <p class="text-sm font-bold text-slate-900">
                {{ r.user?.name }}
                <span class="font-normal text-slate-500">· {{ r.user?.email }}</span>
              </p>
              <p class="text-xs text-slate-500">
                {{ r.event?.title }} · {{ formatDateTime(r.createdAt) }}
              </p>
            </div>
            <div class="flex items-center gap-3">
              <StarRating :model-value="r.rating" readonly size="sm" />
              <span
                class="rounded-lg px-2.5 py-0.5 text-xs font-bold"
                :class="r.isHidden ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'"
              >
                {{ r.isHidden ? 'Oculta' : 'Visible' }}
              </span>
            </div>
          </div>

          <p v-if="r.comment" class="mt-2 text-sm whitespace-pre-line text-slate-700">{{ r.comment }}</p>
          <p v-else class="mt-2 text-xs text-slate-400 italic">Sin comentario (solo calificación)</p>
          <p v-if="r.isHidden && r.moderationReason" class="mt-1 text-xs text-amber-800">
            Motivo de moderación: {{ r.moderationReason }}
          </p>

          <div class="mt-3 flex gap-2">
            <button
              v-if="!r.isHidden"
              type="button"
              class="btn-secondary !px-3 !py-1.5 !text-xs"
              @click="hiding = r"
            >
              <EyeOff class="h-3.5 w-3.5" />
              Ocultar
            </button>
            <button
              v-else
              type="button"
              class="btn-secondary !px-3 !py-1.5 !text-xs"
              :disabled="busy"
              @click="setHidden(r, false)"
            >
              <Eye class="h-3.5 w-3.5" />
              Mostrar
            </button>
            <button type="button" class="btn-secondary !px-3 !py-1.5 !text-xs !text-rose-700" @click="deleting = r">
              <Trash2 class="h-3.5 w-3.5" />
              Eliminar
            </button>
          </div>
        </li>
      </ul>
    </div>

    <PaginationBar v-if="pagination" :pagination="pagination" @change="(p) => { filters.page = p; load(); }" />

    <ConfirmModal
      v-if="hiding"
      title="Ocultar reseña"
      message="La reseña dejará de ser pública y no contará para el promedio del evento. El autor aún podrá verla."
      confirm-text="Ocultar"
      :danger="false"
      :loading="busy"
      @confirm="setHidden(hiding, true, reason)"
      @cancel="(hiding = null), (reason = '')"
    >
      <label class="mb-1 block text-xs font-semibold text-slate-600">Motivo (opcional)</label>
      <input v-model.trim="reason" type="text" maxlength="300" placeholder="Ej. Lenguaje inapropiado" class="input-field" />
    </ConfirmModal>

    <ConfirmModal
      v-if="deleting"
      title="¿Eliminar esta reseña?"
      message="Se borrará de forma permanente y el promedio del evento se recalculará."
      confirm-text="Sí, eliminar"
      :loading="busy"
      @confirm="confirmDelete"
      @cancel="deleting = null"
    />
  </div>
</template>
