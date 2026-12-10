<script setup>
// Componente de calificación por estrellas con dos modos: `readonly` (muestra
// un promedio, admite decimales) e interactivo (v-model numérico 1-5, usado
// en el formulario de reseñas).
import { computed, ref } from 'vue';
import { Star } from '@lucide/vue';

const props = defineProps({
  modelValue: { type: Number, default: 0 },
  readonly: { type: Boolean, default: false },
  size: { type: String, default: 'md' }, // sm | md | lg
});
const emit = defineEmits(['update:modelValue']);

const hover = ref(0);
const sizeClass = computed(() => ({ sm: 'h-3.5 w-3.5', md: 'h-5 w-5', lg: 'h-7 w-7' })[props.size] || 'h-5 w-5');
const shown = computed(() => (hover.value || props.modelValue || 0));
// En modo lectura se admiten decimales (promedios): el relleno se recorta al porcentaje exacto.
const fillWidth = computed(() => `${Math.max(0, Math.min(5, props.modelValue || 0)) * 20}%`);
</script>

<template>
  <!-- Solo lectura: estrellas grises con una capa dorada recortada al porcentaje -->
  <span
    v-if="readonly"
    class="relative inline-flex"
    role="img"
    :aria-label="`${(modelValue || 0).toFixed(1)} de 5 estrellas`"
  >
    <span class="inline-flex gap-0.5">
      <Star v-for="n in 5" :key="n" :class="sizeClass" class="text-slate-300" />
    </span>
    <span class="absolute inset-y-0 left-0 overflow-hidden" :style="{ width: fillWidth }">
      <span class="inline-flex gap-0.5">
        <Star
          v-for="n in 5"
          :key="n"
          :class="sizeClass"
          class="shrink-0 fill-amber-400 text-amber-400"
        />
      </span>
    </span>
  </span>

  <!-- Interactivo -->
  <span v-else class="inline-flex gap-1" role="radiogroup" aria-label="Calificación">
    <button
      v-for="n in 5"
      :key="n"
      type="button"
      role="radio"
      :aria-checked="modelValue === n"
      :aria-label="`${n} ${n === 1 ? 'estrella' : 'estrellas'}`"
      class="rounded-md p-0.5 transition hover:scale-110 focus-visible:outline-2 focus-visible:outline-indigo-600"
      @mouseenter="hover = n"
      @mouseleave="hover = 0"
      @click="emit('update:modelValue', n)"
    >
      <Star
        :class="[sizeClass, n <= shown ? 'fill-amber-400 text-amber-400' : 'text-slate-300']"
      />
    </button>
  </span>
</template>
