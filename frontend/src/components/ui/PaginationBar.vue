<script setup>
// Barra de paginación genérica: recibe el objeto `pagination` que devuelven
// los endpoints paginados del backend ({ page, totalPages, hasPrevPage, ... })
// y emite 'change' con el número de página deseado (el padre hace la carga real).
import { ChevronLeft, ChevronRight } from '@lucide/vue';

defineProps({
  pagination: {
    type: Object,
    required: true,
  },
});

const emit = defineEmits(['change']);
</script>

<template>
  <div
    v-if="pagination && pagination.totalPages > 1"
    class="mt-8 flex items-center justify-between border-t border-slate-200 pt-5"
  >
    <button
      type="button"
      class="btn-secondary !py-2"
      :disabled="!pagination.hasPrevPage"
      @click="emit('change', pagination.page - 1)"
    >
      <ChevronLeft class="h-4 w-4" />
      Anterior
    </button>

    <span class="text-sm font-medium text-slate-600">
      Página <strong class="text-slate-900">{{ pagination.page }}</strong> de
      <strong class="text-slate-900">{{ pagination.totalPages }}</strong>
      <span class="hidden text-slate-400 sm:inline"> ({{ pagination.total }} registros)</span>
    </span>

    <button
      type="button"
      class="btn-secondary !py-2"
      :disabled="!pagination.hasNextPage"
      @click="emit('change', pagination.page + 1)"
    >
      Siguiente
      <ChevronRight class="h-4 w-4" />
    </button>
  </div>
</template>
