<script setup>
// Tarjeta de evento reutilizable (cartelera pública, resultados de búsqueda,
// eventos destacados del Home). Es un simple RouterLink hacia el detalle del evento.
import { Calendar, MapPin, Users } from '@lucide/vue';
import { formatDateTime, formatPrice, MODALITY_LABELS } from '@/utils/formatters';

defineProps({
  event: {
    type: Object,
    required: true,
  },
});
</script>

<template>
  <RouterLink
    :to="{ name: 'event-detail', params: { slug: event.slug || event._id } }"
    class="card group flex flex-col overflow-hidden transition duration-200 hover:-translate-y-0.5 hover:shadow-md"
  >
    <!-- Portada -->
    <div class="relative aspect-16/10 w-full overflow-hidden bg-slate-200">
      <img
        v-if="event.imageUrl"
        :src="event.imageUrl"
        :alt="event.title"
        loading="lazy"
        class="h-full w-full object-cover transition duration-300 group-hover:scale-105"
      />
      <div
        v-else
        class="flex h-full w-full items-end p-5 text-white"
        :style="{
          background: `linear-gradient(135deg, ${event.category?.color || '#4f46e5'}, #0f172a)`,
        }"
      >
        <span class="text-xs font-semibold tracking-wider uppercase opacity-80">
          {{ event.category?.name || 'EventHub' }}
        </span>
      </div>

      <!-- Precio -->
      <span
        class="absolute top-3 right-3 rounded-xl px-3 py-1 text-xs font-bold shadow-sm backdrop-blur"
        :class="
          event.price === 0
            ? 'bg-emerald-600 text-white'
            : 'bg-white/95 text-slate-900'
        "
      >
        {{ formatPrice(event.price, event.currency) }}
      </span>

      <!-- Categoría -->
      <span
        v-if="event.category?.name"
        class="absolute top-3 left-3 rounded-xl bg-slate-900/75 px-3 py-1 text-xs font-semibold text-white backdrop-blur"
      >
        {{ event.category.name }}
      </span>
    </div>

    <!-- Contenido -->
    <div class="flex flex-1 flex-col p-5">
      <div class="flex items-center gap-2 text-xs font-medium text-indigo-600">
        <Calendar class="h-3.5 w-3.5 shrink-0" />
        <span>{{ formatDateTime(event.date) }}</span>
        <span class="text-slate-300">·</span>
        <span class="text-slate-500">{{ MODALITY_LABELS[event.modality] || event.modality }}</span>
      </div>

      <h3 class="mt-2 line-clamp-2 text-base font-bold text-slate-900 group-hover:text-indigo-600">
        {{ event.title }}
      </h3>

      <p class="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-600">
        {{ event.description }}
      </p>

      <div class="mt-auto space-y-2 pt-4 text-xs text-slate-500">
        <div class="flex items-center gap-1.5">
          <MapPin class="h-3.5 w-3.5 shrink-0 text-slate-400" />
          <span class="truncate">{{ event.location }}</span>
        </div>

        <div class="flex items-center justify-between border-t border-slate-100 pt-2.5">
          <span class="inline-flex items-center gap-1.5">
            <Users class="h-3.5 w-3.5 text-slate-400" />
            <span v-if="event.availableSpots > 0">
              <strong class="text-slate-700">{{ event.availableSpots }}</strong> cupos libres
            </span>
            <span v-else class="font-semibold text-rose-600">Agotado</span>
          </span>

          <span class="font-semibold text-indigo-600 group-hover:translate-x-0.5 transition">
            Ver detalle →
          </span>
        </div>
      </div>
    </div>
  </RouterLink>
</template>
