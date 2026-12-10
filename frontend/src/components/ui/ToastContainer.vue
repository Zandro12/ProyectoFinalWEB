<script setup>
// Contenedor global de notificaciones "toast" (montado una sola vez en
// App.vue): lee la cola reactiva de toast.store y la renderiza en la esquina
// inferior derecha con animación de entrada/salida.
import { CheckCircle2, AlertCircle, Info, X } from '@lucide/vue';
import { useToastStore } from '@/stores/toast.store';

const toast = useToastStore();

// Clases de color según el tipo de notificación.
const styles = {
  success: 'border-emerald-200 bg-emerald-50 text-emerald-900',
  error: 'border-rose-200 bg-rose-50 text-rose-900',
  info: 'border-indigo-200 bg-indigo-50 text-indigo-900',
};
</script>

<template>
  <div
    class="pointer-events-none fixed right-4 bottom-4 z-50 flex w-full max-w-sm flex-col gap-2.5 px-4 sm:px-0"
    aria-live="polite"
  >
    <TransitionGroup
      enter-active-class="transition duration-200 ease-out"
      enter-from-class="translate-y-3 opacity-0"
      enter-to-class="translate-y-0 opacity-100"
      leave-active-class="transition duration-150 ease-in"
      leave-from-class="opacity-100"
      leave-to-class="opacity-0"
    >
      <div
        v-for="item in toast.items"
        :key="item.id"
        class="pointer-events-auto flex items-start gap-3 rounded-xl border p-3.5 shadow-lg backdrop-blur"
        :class="styles[item.type] || styles.info"
      >
        <CheckCircle2 v-if="item.type === 'success'" class="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
        <AlertCircle v-else-if="item.type === 'error'" class="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
        <Info v-else class="mt-0.5 h-5 w-5 shrink-0 text-indigo-600" />

        <p class="flex-1 text-sm font-medium leading-snug">{{ item.message }}</p>

        <button
          type="button"
          class="rounded-lg p-1 opacity-70 transition hover:opacity-100"
          @click="toast.dismiss(item.id)"
        >
          <X class="h-4 w-4" />
        </button>
      </div>
    </TransitionGroup>
  </div>
</template>
