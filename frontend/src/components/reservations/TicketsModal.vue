<script setup>
// Modal usado en "Mis reservaciones" para mostrar las entradas con código QR
// de una reservación confirmada (una entrada por espacio reservado), permitir
// descargarlas y ver si ya fueron usadas o canceladas.
import { onBeforeUnmount, onMounted } from 'vue';
import { X, Download, Loader2, QrCode } from '@lucide/vue';
import { formatDateTime, TICKET_STATUS_META } from '@/utils/formatters';

const props = defineProps({
  reservation: { type: Object, required: true },
  tickets: { type: Array, default: () => [] },
  loading: { type: Boolean, default: false },
});
const emit = defineEmits(['close']);

// Permite cerrar el modal con la tecla Escape mientras está abierto.
function onKey(e) {
  if (e.key === 'Escape') emit('close');
}
onMounted(() => document.addEventListener('keydown', onKey));
onBeforeUnmount(() => document.removeEventListener('keydown', onKey));

// Nombre de archivo sugerido al descargar la imagen del QR de una entrada.
function fileName(ticket) {
  return `entrada-${props.reservation.code}-${ticket.seat}.png`;
}
</script>

<template>
  <div
    class="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/50 p-4 backdrop-blur-xs sm:items-center"
    role="dialog"
    aria-modal="true"
    @click.self="emit('close')"
  >
    <div class="card w-full max-w-2xl p-5 shadow-xl sm:p-6">
      <div class="flex items-start justify-between gap-4">
        <div class="min-w-0">
          <p class="inline-flex items-center gap-1.5 text-xs font-bold tracking-wider text-indigo-600 uppercase">
            <QrCode class="h-4 w-4" />
            Entradas digitales
          </p>
          <h2 class="mt-1 truncate text-lg font-extrabold text-slate-900">
            {{ reservation.event?.title }}
          </h2>
          <p class="text-xs text-slate-500">
            {{ formatDateTime(reservation.event?.date) }} · {{ reservation.event?.location }}
          </p>
        </div>
        <button
          type="button"
          class="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
          aria-label="Cerrar"
          @click="emit('close')"
        >
          <X class="h-5 w-5" />
        </button>
      </div>

      <div v-if="loading" class="flex justify-center py-16">
        <Loader2 class="h-8 w-8 animate-spin text-indigo-600" />
      </div>

      <p v-else-if="!tickets.length" class="py-12 text-center text-sm text-slate-500">
        Esta reservación no tiene entradas disponibles.
      </p>

      <div v-else class="mt-5 grid gap-4 sm:grid-cols-2">
        <div
          v-for="ticket in tickets"
          :key="ticket._id"
          class="rounded-2xl border border-slate-200 p-4 text-center"
          :class="ticket.status !== 'valid' ? 'bg-slate-50' : 'bg-white'"
        >
          <div class="flex items-center justify-between">
            <span class="text-sm font-bold text-slate-900">Entrada {{ ticket.seat }}</span>
            <span
              class="rounded-lg px-2.5 py-0.5 text-xs font-bold"
              :class="(TICKET_STATUS_META[ticket.status] || TICKET_STATUS_META.valid).classes"
            >
              {{ (TICKET_STATUS_META[ticket.status] || {}).label || ticket.status }}
            </span>
          </div>

          <div class="relative mx-auto mt-3 w-44">
            <img
              :src="ticket.qrDataUrl"
              :alt="`Código QR de la entrada ${ticket.seat}`"
              class="w-full rounded-lg border border-slate-200 bg-white p-1"
              :class="ticket.status !== 'valid' ? 'opacity-30' : ''"
            />
            <span
              v-if="ticket.status !== 'valid'"
              class="absolute inset-0 flex items-center justify-center text-sm font-extrabold tracking-widest text-slate-700 uppercase"
            >
              {{ ticket.status === 'used' ? 'Usada' : 'Cancelada' }}
            </span>
          </div>

          <p class="mt-3 font-mono text-[11px] break-all text-slate-500">{{ ticket.ticketCode }}</p>
          <p v-if="ticket.usedAt" class="mt-1 text-xs text-slate-500">
            Ingreso registrado: {{ formatDateTime(ticket.usedAt) }}
          </p>

          <a
            v-if="ticket.status === 'valid'"
            :href="ticket.qrDataUrl"
            :download="fileName(ticket)"
            class="btn-secondary mt-3 w-full !py-2 !text-xs"
          >
            <Download class="h-4 w-4" />
            Descargar QR
          </a>
        </div>
      </div>

      <p v-if="tickets.some((t) => t.status === 'valid')" class="mt-5 text-center text-xs text-slate-500">
        Presenta el QR en la puerta del evento. Cada entrada solo puede usarse una vez.
      </p>
    </div>
  </div>
</template>
