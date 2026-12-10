<script setup>
import { computed } from 'vue';

// Gráfico de barras simple (sin librerías): cada punto es { date, value }.
const props = defineProps({
  points: { type: Array, default: () => [] },
  label: { type: String, default: 'reservaciones' },
  height: { type: Number, default: 120 },
});

// Valor máximo de la serie, usado para escalar la altura de las barras (evita división por 0).
const max = computed(() => Math.max(1, ...props.points.map((p) => p.value)));
// Suma total de la serie, mostrada como resumen del periodo.
const total = computed(() => props.points.reduce((acc, p) => acc + p.value, 0));

/** Calcula la altura (%) de una barra en proporción al valor máximo de la serie. */
function barHeight(value) {
  if (!value) return '2px';
  return `${Math.max(6, (value / max.value) * 100)}%`;
}

/** Convierte una fecha ISO (YYYY-MM-DD) a formato corto DD/MM para las etiquetas del eje. */
function shortDate(iso) {
  const [, m, d] = String(iso).split('-');
  return `${d}/${m}`;
}
</script>

<template>
  <div>
    <div class="flex items-end gap-0.5" :style="{ height: `${height}px` }">
      <div
        v-for="p in points"
        :key="p.date"
        class="group relative flex h-full min-w-0 flex-1 items-end"
        :title="`${shortDate(p.date)}: ${p.value} ${label}`"
      >
        <div
          class="w-full rounded-t-sm transition-colors"
          :class="p.value ? 'bg-indigo-500 group-hover:bg-indigo-700' : 'bg-slate-200'"
          :style="{ height: barHeight(p.value) }"
        ></div>
      </div>
    </div>
    <div v-if="points.length" class="mt-1.5 flex justify-between text-[11px] text-slate-400">
      <span>{{ shortDate(points[0].date) }}</span>
      <span class="font-semibold text-slate-500">{{ total }} {{ label }} en el periodo</span>
      <span>{{ shortDate(points[points.length - 1].date) }}</span>
    </div>
  </div>
</template>
