<script setup>
// Modal de confirmación genérico y reutilizable (reemplaza a window.confirm en
// las acciones destructivas o sensibles: cancelar/eliminar eventos, ocultar
// reseñas, ejecutar un cron job manualmente, etc.). Acepta contenido extra via
// slot (por ejemplo, un input para el motivo).
import { onBeforeUnmount, onMounted } from 'vue';
import { AlertTriangle } from '@lucide/vue';

const props = defineProps({
  title: { type: String, required: true },
  message: { type: String, default: '' },
  confirmText: { type: String, default: 'Confirmar' },
  cancelText: { type: String, default: 'Volver' },
  danger: { type: Boolean, default: true },
  loading: { type: Boolean, default: false },
});
const emit = defineEmits(['confirm', 'cancel']);

// Permite cancelar el modal con la tecla Escape, salvo que haya una acción en curso.
function onKey(e) {
  if (e.key === 'Escape' && !props.loading) emit('cancel');
}
onMounted(() => document.addEventListener('keydown', onKey));
onBeforeUnmount(() => document.removeEventListener('keydown', onKey));
</script>

<template>
  <div
    class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
    role="dialog"
    aria-modal="true"
    @click.self="!loading && emit('cancel')"
  >
    <div class="card w-full max-w-md p-6 shadow-xl">
      <div class="flex items-start gap-3">
        <span
          class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
          :class="danger ? 'bg-rose-100 text-rose-600' : 'bg-indigo-100 text-indigo-600'"
        >
          <AlertTriangle class="h-5 w-5" />
        </span>
        <div class="min-w-0">
          <h2 class="text-base font-bold text-slate-900">{{ title }}</h2>
          <p v-if="message" class="mt-1 text-sm text-slate-600">{{ message }}</p>
        </div>
      </div>

      <div v-if="$slots.default" class="mt-4"><slot /></div>

      <div class="mt-6 flex justify-end gap-2">
        <button type="button" class="btn-secondary" :disabled="loading" @click="emit('cancel')">
          {{ cancelText }}
        </button>
        <button
          type="button"
          :class="danger ? 'btn-danger' : 'btn-primary'"
          :disabled="loading"
          @click="emit('confirm')"
        >
          {{ loading ? 'Procesando...' : confirmText }}
        </button>
      </div>
    </div>
  </div>
</template>
