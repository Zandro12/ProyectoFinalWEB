<script setup>
// Caja de reserva mostrada en el detalle de un evento (EventDetailView).
// Controla la cantidad a reservar, muestra el total y, si el usuario ya tiene
// una reservación confirmada en este evento, la muestra en vez del formulario.
import { computed, onMounted, ref, watch } from 'vue';
import { Minus, Plus, Ticket, CheckCircle2, Loader2 } from '@lucide/vue';
import { api, getErrorMessage } from '@/services/api';
import { useToastStore } from '@/stores/toast.store';
import { formatPrice } from '@/utils/formatters';

const props = defineProps({
  event: { type: Object, required: true },
});
// Se emite al reservar para que la vista recargue los cupos disponibles.
const emit = defineEmits(['reserved']);

const MAX_PER_RESERVATION = 10;
const toast = useToastStore();

const quantity = ref(1);
const submitting = ref(false);
const checking = ref(true);
const activeReservation = ref(null);

const maxQuantity = computed(() => Math.max(1, Math.min(MAX_PER_RESERVATION, props.event.availableSpots)));
const total = computed(() => Number(props.event.price || 0) * quantity.value);

// Si el cupo baja mientras el usuario elige, se ajusta la cantidad.
watch(maxQuantity, (max) => {
  if (quantity.value > max) quantity.value = max;
});

/** Suma/resta `delta` a la cantidad, respetando el mínimo de 1 y el máximo permitido. */
function change(delta) {
  quantity.value = Math.min(maxQuantity.value, Math.max(1, quantity.value + delta));
}

// ¿El usuario ya tiene una reservación activa en este evento?
async function loadActiveReservation() {
  checking.value = true;
  try {
    const { data } = await api.get('/reservations/mine', { params: { status: 'confirmed', limit: 50 } });
    activeReservation.value =
      data.data.items.find((r) => String(r.event?._id || r.event) === String(props.event._id)) || null;
  } catch {
    activeReservation.value = null; // si falla, el backend igualmente rechaza duplicados
  } finally {
    checking.value = false;
  }
}

/**
 * Crea la reservación en backend (que descuenta cupos de forma atómica) y,
 * de tener éxito, genera las entradas con QR asociadas. Si falla (p. ej. el
 * evento se agotó justo antes), igual emite 'reserved' para refrescar cupos.
 */
async function reserve() {
  submitting.value = true;
  try {
    const { data } = await api.post('/reservations', {
      eventId: props.event._id,
      quantity: quantity.value,
    });
    activeReservation.value = data.data.reservation;
    toast.success('¡Reservación confirmada! Revisa tus entradas con código QR.');
    emit('reserved');
  } catch (err) {
    toast.error(getErrorMessage(err, 'No se pudo completar la reservación'));
    emit('reserved'); // refresca los cupos si cambiaron (por ejemplo, evento agotado)
  } finally {
    submitting.value = false;
  }
}

onMounted(loadActiveReservation);
</script>

<template>
  <div class="rounded-xl border border-indigo-100 bg-indigo-50/70 p-4 text-sm text-indigo-950">
    <div v-if="checking" class="flex justify-center py-3">
      <Loader2 class="h-5 w-5 animate-spin text-indigo-600" />
    </div>

    <!-- Ya reservó -->
    <div v-else-if="activeReservation" class="space-y-3 text-center">
      <CheckCircle2 class="mx-auto h-8 w-8 text-emerald-600" />
      <div>
        <p class="font-bold text-slate-900">Ya tienes una reservación confirmada</p>
        <p class="mt-0.5 text-xs text-slate-600">
          Código <span class="font-mono font-semibold">{{ activeReservation.code }}</span> ·
          {{ activeReservation.quantity }}
          {{ activeReservation.quantity === 1 ? 'espacio' : 'espacios' }}
        </p>
      </div>
      <RouterLink :to="{ name: 'my-reservations' }" class="btn-primary w-full">
        <Ticket class="h-4 w-4" />
        Ver mis entradas con QR
      </RouterLink>
    </div>

    <!-- Reservar -->
    <form v-else class="space-y-4" @submit.prevent="reserve">
      <div>
        <p class="font-bold text-slate-900">Reserva tu lugar</p>
        <p class="text-xs text-slate-600">
          Quedan {{ event.availableSpots }} {{ event.availableSpots === 1 ? 'espacio' : 'espacios' }}.
          Máximo {{ MAX_PER_RESERVATION }} por reservación.
        </p>
      </div>

      <div class="flex items-center justify-between rounded-xl bg-white p-2 shadow-xs">
        <button
          type="button"
          class="rounded-lg p-2 text-slate-600 hover:bg-slate-100 disabled:opacity-40"
          :disabled="quantity <= 1 || submitting"
          aria-label="Reducir cantidad"
          @click="change(-1)"
        >
          <Minus class="h-4 w-4" />
        </button>
        <div class="text-center">
          <p class="text-xl font-extrabold text-slate-900">{{ quantity }}</p>
          <p class="text-[11px] text-slate-500">{{ quantity === 1 ? 'espacio' : 'espacios' }}</p>
        </div>
        <button
          type="button"
          class="rounded-lg p-2 text-slate-600 hover:bg-slate-100 disabled:opacity-40"
          :disabled="quantity >= maxQuantity || submitting"
          aria-label="Aumentar cantidad"
          @click="change(1)"
        >
          <Plus class="h-4 w-4" />
        </button>
      </div>

      <div class="flex items-center justify-between border-t border-indigo-100 pt-3">
        <span class="text-xs font-semibold text-slate-600">Total</span>
        <span class="text-lg font-extrabold text-slate-900">{{ formatPrice(total, event.currency) }}</span>
      </div>

      <button type="submit" class="btn-primary w-full" :disabled="submitting">
        <Loader2 v-if="submitting" class="h-4 w-4 animate-spin" />
        <Ticket v-else class="h-4 w-4" />
        {{ submitting ? 'Reservando...' : 'Confirmar reservación' }}
      </button>
    </form>
  </div>
</template>
