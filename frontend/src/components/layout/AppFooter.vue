<script setup>
// Pie de página estático que se muestra en todas las vistas (vía App.vue).
import { Calendar } from '@lucide/vue';
</script>

<template>
  <footer class="border-t border-slate-200 bg-white">
    <div
      class="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 py-8 text-sm text-slate-500 sm:flex-row sm:px-6 lg:px-8"
    >
      <div class="flex items-center gap-2 font-semibold text-slate-700">
        <Calendar class="h-4 w-4 text-indigo-600" />
        <span>EventHub</span>
        <span class="font-normal text-slate-400">· Gestión de eventos y reservaciones</span>
      </div>
      <p>© {{ new Date().getFullYear() }} EventHub — Proyecto Final Web II</p>
    </div>
  </footer>
</template>
