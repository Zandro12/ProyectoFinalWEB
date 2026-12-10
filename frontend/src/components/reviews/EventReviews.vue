<script setup>
// Sección de reseñas del detalle de un evento: muestra el resumen de
// calificaciones, permite crear/editar/eliminar la reseña propia (solo
// asistentes con reservación confirmada) y lista las reseñas de los demás.
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { MessageSquare, Pencil, Trash2, Loader2, EyeOff, Send } from '@lucide/vue';
import StarRating from '@/components/ui/StarRating.vue';
import ConfirmModal from '@/components/ui/ConfirmModal.vue';
import PaginationBar from '@/components/ui/PaginationBar.vue';
import { api, getErrorMessage } from '@/services/api';
import { useAuthStore } from '@/stores/auth.store';
import { useToastStore } from '@/stores/toast.store';
import { formatDateTime } from '@/utils/formatters';

const props = defineProps({
  eventId: { type: String, required: true },
  // Al cambiar este valor se recargan las reseñas (por ejemplo, tras reservar el evento y poder calificar).
  reloadKey: { type: Number, default: 0 },
});
// Se emite cuando cambia el promedio del evento (crear, editar o eliminar una reseña).
const emit = defineEmits(['changed']);

const MAX_COMMENT = 1000;
const auth = useAuthStore();
const toast = useToastStore();

const items = ref([]);
const pagination = ref(null);
const summary = ref({ averageRating: 0, ratingsCount: 0, distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } });
const myReview = ref(null);
const canReview = ref(false);
const loading = ref(true);
const saving = ref(false);
const editing = ref(false);
const confirmDelete = ref(false);
const deleting = ref(false);

const filters = reactive({ page: 1, sort: 'recent', rating: '' });
const form = reactive({ rating: 0, comment: '' });

const showForm = computed(() => editing.value || (canReview.value && !myReview.value));
const myReviewVisible = computed(() => myReview.value && !myReview.value.isHidden);

// Porcentaje que representa una cantidad de estrellas dentro del total de calificaciones (barra de distribución).
function percentOf(stars) {
  const total = summary.value.ratingsCount || 0;
  return total ? Math.round(((summary.value.distribution[stars] || 0) / total) * 100) : 0;
}

/** Carga una página de reseñas del evento junto con el resumen, la reseña propia y si el usuario puede calificar. */
async function load() {
  loading.value = true;
  try {
    const params = { page: filters.page, limit: 5, sort: filters.sort };
    if (filters.rating) params.rating = filters.rating;
    const { data } = await api.get(`/reviews/event/${props.eventId}`, { params });
    items.value = data.data.items;
    pagination.value = data.data.pagination;
    summary.value = data.data.summary;
    myReview.value = data.data.myReview;
    canReview.value = data.data.canReview;
  } catch (err) {
    toast.error(getErrorMessage(err, 'No se pudieron cargar las reseñas'));
  } finally {
    loading.value = false;
  }
}

// Precarga el formulario con los valores de la reseña propia y entra en modo edición.
function startEdit() {
  form.rating = myReview.value.rating;
  form.comment = myReview.value.comment || '';
  editing.value = true;
}

// Sale del modo edición y limpia el formulario.
function cancelEdit() {
  editing.value = false;
  form.rating = 0;
  form.comment = '';
}

/** Crea una reseña nueva o actualiza la propia, según `editing`, y notifica el cambio al padre. */
async function submit() {
  if (!form.rating) {
    toast.error('Selecciona una calificación de 1 a 5 estrellas');
    return;
  }
  saving.value = true;
  try {
    if (editing.value) {
      await api.patch(`/reviews/${myReview.value._id}`, { rating: form.rating, comment: form.comment });
      toast.success('Reseña actualizada');
    } else {
      await api.post('/reviews', { eventId: props.eventId, rating: form.rating, comment: form.comment });
      toast.success('¡Gracias por calificar este evento!');
    }
    cancelEdit();
    filters.page = 1;
    await load();
    emit('changed');
  } catch (err) {
    toast.error(getErrorMessage(err));
  } finally {
    saving.value = false;
  }
}

/** Elimina la reseña propia y recarga el listado y el resumen del evento. */
async function removeReview() {
  deleting.value = true;
  try {
    await api.delete(`/reviews/${myReview.value._id}`);
    toast.success('Reseña eliminada');
    confirmDelete.value = false;
    cancelEdit();
    filters.page = 1;
    await load();
    emit('changed');
  } catch (err) {
    toast.error(getErrorMessage(err));
  } finally {
    deleting.value = false;
  }
}

// Reinicia a la página 1 y vuelve a cargar al cambiar el filtro de estrellas u orden.
function changeFilter() {
  filters.page = 1;
  load();
}

// Indica si una reseña de la lista es la del usuario autenticado (para mostrar sus acciones).
const isMine = (review) => myReview.value && review._id === myReview.value._id;

onMounted(load);
watch(() => props.reloadKey, load);
</script>

<template>
  <section class="card p-6 sm:p-8" aria-labelledby="reviews-title">
    <div class="flex items-center gap-2">
      <MessageSquare class="h-5 w-5 text-indigo-600" />
      <h2 id="reviews-title" class="text-sm font-bold tracking-wide text-slate-900 uppercase">
        Comentarios y calificaciones
      </h2>
    </div>

    <div v-if="loading && !items.length && !summary.ratingsCount" class="flex justify-center py-10">
      <Loader2 class="h-7 w-7 animate-spin text-indigo-600" />
    </div>

    <template v-else>
      <!-- Resumen -->
      <div class="mt-5 grid gap-6 sm:grid-cols-[auto_1fr] sm:items-center">
        <div class="text-center sm:pr-6">
          <p class="text-5xl font-extrabold text-slate-900">
            {{ summary.ratingsCount ? summary.averageRating.toFixed(1) : '—' }}
          </p>
          <div class="mt-1 flex justify-center">
            <StarRating :model-value="summary.averageRating" readonly />
          </div>
          <p class="mt-1 text-xs text-slate-500">
            {{ summary.ratingsCount }} {{ summary.ratingsCount === 1 ? 'calificación' : 'calificaciones' }}
          </p>
        </div>

        <div class="space-y-1.5">
          <div v-for="stars in [5, 4, 3, 2, 1]" :key="stars" class="flex items-center gap-2 text-xs">
            <span class="w-8 shrink-0 font-semibold text-slate-600">{{ stars }} ★</span>
            <div class="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
              <div class="h-full rounded-full bg-amber-400" :style="{ width: `${percentOf(stars)}%` }"></div>
            </div>
            <span class="w-8 shrink-0 text-right text-slate-500">{{ summary.distribution[stars] || 0 }}</span>
          </div>
        </div>
      </div>

      <!-- Formulario (crear / editar) -->
      <form
        v-if="auth.isAuthenticated && showForm"
        class="mt-6 space-y-3 rounded-xl border border-indigo-100 bg-indigo-50/50 p-4"
        @submit.prevent="submit"
      >
        <p class="text-sm font-bold text-slate-900">
          {{ editing ? 'Editar tu reseña' : 'Cuéntanos qué te pareció' }}
        </p>
        <StarRating v-model="form.rating" size="lg" />
        <div>
          <textarea
            v-model="form.comment"
            rows="3"
            :maxlength="MAX_COMMENT"
            placeholder="Escribe un comentario (opcional)..."
            class="input-field"
          ></textarea>
          <p class="mt-1 text-right text-[11px] text-slate-400">{{ form.comment.length }} / {{ MAX_COMMENT }}</p>
        </div>
        <div class="flex gap-2">
          <button type="submit" class="btn-primary" :disabled="saving">
            <Send class="h-4 w-4" />
            {{ saving ? 'Guardando...' : editing ? 'Guardar cambios' : 'Publicar reseña' }}
          </button>
          <button v-if="editing" type="button" class="btn-secondary" @click="cancelEdit">Cancelar</button>
        </div>
      </form>

      <!-- Mensajes cuando no puede calificar -->
      <p
        v-else-if="!auth.isAuthenticated"
        class="mt-6 rounded-xl bg-slate-50 p-4 text-center text-sm text-slate-600"
      >
        <RouterLink :to="{ name: 'login', query: { redirect: $route.fullPath } }" class="font-semibold text-indigo-600">
          Inicia sesión
        </RouterLink>
        y reserva este evento para poder calificarlo.
      </p>
      <p
        v-else-if="!myReview && !canReview"
        class="mt-6 rounded-xl bg-slate-50 p-4 text-center text-sm text-slate-600"
      >
        {{
          auth.isAttendee
            ? 'Solo los asistentes con una reservación confirmada pueden calificar este evento.'
            : 'Las calificaciones están disponibles para los asistentes que reservaron el evento.'
        }}
      </p>

      <!-- Reseña propia oculta por moderación -->
      <div
        v-if="myReview && myReview.isHidden"
        class="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900"
      >
        <EyeOff class="mt-0.5 h-4 w-4 shrink-0" />
        <div class="min-w-0 flex-1">
          <p class="font-semibold">Tu reseña fue ocultada por un administrador y no es visible públicamente.</p>
          <p v-if="myReview.moderationReason" class="text-xs">Motivo: {{ myReview.moderationReason }}</p>
          <div class="mt-2 flex gap-3 text-xs font-semibold">
            <button type="button" class="underline" @click="startEdit">Editarla</button>
            <button type="button" class="text-rose-700 underline" @click="confirmDelete = true">Eliminarla</button>
          </div>
        </div>
      </div>

      <!-- Filtros -->
      <div v-if="summary.ratingsCount" class="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5">
        <h3 class="text-sm font-bold text-slate-900">Opiniones de asistentes</h3>
        <div class="flex gap-2">
          <select v-model="filters.rating" class="input-field !w-auto !py-1.5 !text-xs" @change="changeFilter">
            <option value="">Todas las estrellas</option>
            <option v-for="n in [5, 4, 3, 2, 1]" :key="n" :value="n">{{ n }} estrellas</option>
          </select>
          <select v-model="filters.sort" class="input-field !w-auto !py-1.5 !text-xs" @change="changeFilter">
            <option value="recent">Más recientes</option>
            <option value="highest">Mejor calificadas</option>
            <option value="lowest">Peor calificadas</option>
          </select>
        </div>
      </div>

      <!-- Lista -->
      <ul v-if="items.length" class="mt-4 divide-y divide-slate-100">
        <li v-for="review in items" :key="review._id" class="py-4">
          <div class="flex items-start justify-between gap-3">
            <div class="flex min-w-0 items-center gap-3">
              <span
                class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-sm font-bold text-indigo-700"
              >
                {{ (review.user?.name || '?').charAt(0).toUpperCase() }}
              </span>
              <div class="min-w-0">
                <p class="truncate text-sm font-bold text-slate-900">
                  {{ review.user?.name || 'Usuario' }}
                  <span
                    v-if="isMine(review)"
                    class="ml-1 rounded-md bg-indigo-100 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700"
                  >
                    Tu reseña
                  </span>
                </p>
                <p class="text-xs text-slate-500">{{ formatDateTime(review.createdAt, { includeTime: false }) }}</p>
              </div>
            </div>
            <StarRating :model-value="review.rating" readonly size="sm" />
          </div>

          <p v-if="review.comment" class="mt-2.5 text-sm leading-relaxed whitespace-pre-line text-slate-700">
            {{ review.comment }}
          </p>

          <div v-if="isMine(review) && myReviewVisible" class="mt-2 flex gap-1">
            <button
              type="button"
              class="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100 hover:text-indigo-600"
              @click="startEdit"
            >
              <Pencil class="h-3.5 w-3.5" />
              Editar
            </button>
            <button
              type="button"
              class="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50"
              @click="confirmDelete = true"
            >
              <Trash2 class="h-3.5 w-3.5" />
              Eliminar
            </button>
          </div>
        </li>
      </ul>

      <p v-else-if="!summary.ratingsCount" class="mt-6 text-center text-sm text-slate-500">
        Aún no hay calificaciones para este evento.
      </p>
      <p v-else class="mt-6 text-center text-sm text-slate-500">No hay reseñas con ese filtro.</p>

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
    </template>

    <ConfirmModal
      v-if="confirmDelete"
      title="¿Eliminar tu reseña?"
      message="Se quitará tu calificación y el promedio del evento se recalculará."
      confirm-text="Sí, eliminar"
      :loading="deleting"
      @confirm="removeReview"
      @cancel="confirmDelete = false"
    />
  </section>
</template>
