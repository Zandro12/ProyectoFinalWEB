<script setup>
// Tarjeta de métrica (KPI) reutilizable para los dashboards de organizador y admin.
defineProps({
  label: { type: String, required: true },
  value: { type: [String, Number], default: '—' },
  hint: { type: String, default: '' },
  icon: { type: [Object, Function], default: null },
  tone: { type: String, default: 'indigo' }, // indigo | emerald | amber | rose | sky | slate
});

// Clases de color por "tono" para el ícono, seleccionables vía la prop `tone`.
const TONES = {
  indigo: 'bg-indigo-50 text-indigo-600',
  emerald: 'bg-emerald-50 text-emerald-600',
  amber: 'bg-amber-50 text-amber-600',
  rose: 'bg-rose-50 text-rose-600',
  sky: 'bg-sky-50 text-sky-600',
  slate: 'bg-slate-100 text-slate-600',
};
</script>

<template>
  <div class="card flex items-start gap-3.5 p-4">
    <span
      v-if="icon"
      class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
      :class="TONES[tone] || TONES.indigo"
    >
      <component :is="icon" class="h-5 w-5" />
    </span>
    <div class="min-w-0">
      <p class="text-xs font-semibold tracking-wide text-slate-500 uppercase">{{ label }}</p>
      <p class="mt-0.5 truncate text-2xl font-extrabold text-slate-900">{{ value }}</p>
      <p v-if="hint" class="mt-0.5 text-xs text-slate-500">{{ hint }}</p>
    </div>
  </div>
</template>
