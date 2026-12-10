<script setup>
// Panel del Dashboard de Organizador para validar el ingreso de asistentes
// escaneando (o pegando) el código/UUID de su entrada QR. El backend marca la
// entrada como usada y rechaza un segundo intento sobre la misma entrada.
import { nextTick, ref } from 'vue';
import { ScanLine, CheckCircle2, XCircle, Loader2 } from '@lucide/vue';
import { api, getErrorMessage } from '@/services/api';
import { formatDateTime } from '@/utils/formatters';

defineProps({
  // Eventos del organizador para acotar la validación: [{ _id, title }]
  events: { type: Array, default: () => [] },
});

const code = ref('');
const eventId = ref('');
const validating = ref(false);
const result = ref(null); // { ok, message, ticket? }
const history = ref([]);
const inputRef = ref(null);

/**
 * Envía el código escaneado/pegado al backend para validar la entrada.
 * Si ya fue usada antes, el backend responde con 409 y aquí se muestra como rechazada.
 * Guarda además un historial local (últimas 5) de las validaciones de esta sesión.
 */
async function validate() {
  const text = code.value.trim();
  if (!text) return;

  validating.value = true;
  try {
    const body = { code: text };
    if (eventId.value) body.eventId = eventId.value;
    const { data } = await api.post('/tickets/validate', body);
    result.value = { ok: true, message: data.message, ticket: data.data.ticket };
  } catch (err) {
    result.value = { ok: false, message: getErrorMessage(err, 'No se pudo validar la entrada') };
  } finally {
    validating.value = false;
    history.value = [{ at: new Date().toISOString(), ...result.value, code: text }, ...history.value].slice(0, 5);
    code.value = '';
    // Deja el campo listo para el siguiente escaneo (lectores QR/USB escriben el código y pulsan Enter).
    await nextTick();
    inputRef.value?.focus();
  }
}
</script>

<template>
  <section class="card p-5 sm:p-6" aria-labelledby="validator-title">
    <div class="flex items-center gap-2">
      <ScanLine class="h-5 w-5 text-indigo-600" />
      <h2 id="validator-title" class="text-sm font-bold tracking-wide text-slate-900 uppercase">
        Validador de entradas QR
      </h2>
    </div>
    <p class="mt-1 text-xs text-slate-500">
      Escanea el QR con un lector o pega el código de la entrada y pulsa Enter para registrar el ingreso.
    </p>

    <form class="mt-4 grid gap-3 sm:grid-cols-3" @submit.prevent="validate">
      <select v-model="eventId" class="input-field sm:col-span-1" aria-label="Evento">
        <option value="">Cualquiera de mis eventos</option>
        <option v-for="ev in events" :key="ev._id" :value="ev._id">{{ ev.title }}</option>
      </select>
      <input
        ref="inputRef"
        v-model="code"
        type="text"
        autocomplete="off"
        spellcheck="false"
        placeholder="Código de la entrada (EH1.… o UUID)"
        class="input-field font-mono sm:col-span-2"
        aria-label="Código de la entrada"
      />
      <button type="submit" class="btn-primary sm:col-span-3" :disabled="validating || !code.trim()">
        <Loader2 v-if="validating" class="h-4 w-4 animate-spin" />
        <ScanLine v-else class="h-4 w-4" />
        {{ validating ? 'Validando...' : 'Validar entrada' }}
      </button>
    </form>

    <!-- Resultado -->
    <div
      v-if="result"
      class="mt-4 flex items-start gap-3 rounded-xl border p-4"
      :class="result.ok ? 'border-emerald-200 bg-emerald-50' : 'border-rose-200 bg-rose-50'"
      role="status"
    >
      <CheckCircle2 v-if="result.ok" class="h-7 w-7 shrink-0 text-emerald-600" />
      <XCircle v-else class="h-7 w-7 shrink-0 text-rose-600" />
      <div class="min-w-0">
        <p class="text-sm font-extrabold" :class="result.ok ? 'text-emerald-900' : 'text-rose-900'">
          {{ result.ok ? 'ENTRADA VÁLIDA' : 'ENTRADA RECHAZADA' }}
        </p>
        <p class="text-sm" :class="result.ok ? 'text-emerald-800' : 'text-rose-800'">{{ result.message }}</p>
        <dl v-if="result.ok" class="mt-2 grid gap-x-6 gap-y-1 text-xs text-emerald-900 sm:grid-cols-2">
          <div><dt class="inline font-semibold">Asistente: </dt><dd class="inline">{{ result.ticket.attendee?.name }}</dd></div>
          <div><dt class="inline font-semibold">Entrada: </dt><dd class="inline">N.º {{ result.ticket.seat }}</dd></div>
          <div class="sm:col-span-2"><dt class="inline font-semibold">Evento: </dt><dd class="inline">{{ result.ticket.event?.title }}</dd></div>
          <div class="sm:col-span-2"><dt class="inline font-semibold">Ingreso: </dt><dd class="inline">{{ formatDateTime(result.ticket.usedAt) }}</dd></div>
        </dl>
      </div>
    </div>

    <!-- Últimas validaciones de esta sesión -->
    <div v-if="history.length > 1" class="mt-4">
      <p class="text-xs font-semibold tracking-wide text-slate-400 uppercase">Últimas validaciones</p>
      <ul class="mt-2 divide-y divide-slate-100 text-xs">
        <li v-for="(h, i) in history" :key="i" class="flex items-center justify-between gap-3 py-1.5">
          <span class="inline-flex min-w-0 items-center gap-1.5">
            <CheckCircle2 v-if="h.ok" class="h-3.5 w-3.5 shrink-0 text-emerald-600" />
            <XCircle v-else class="h-3.5 w-3.5 shrink-0 text-rose-600" />
            <span class="truncate font-mono text-slate-600">{{ h.code }}</span>
          </span>
          <span class="shrink-0 text-slate-400">{{ formatDateTime(h.at) }}</span>
        </li>
      </ul>
    </div>
  </section>
</template>
