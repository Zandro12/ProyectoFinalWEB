<script setup>
// Pestaña del Panel de Administrador que muestra la programación vigente de los
// cron jobs (reportes diarios, recordatorios de eventos) y el historial de sus
// ejecuciones, permitiendo filtrarlas y dispararlas manualmente antes de su hora.
import { onMounted, reactive, ref } from 'vue';
import { Clock, Play, Loader2, RefreshCw, Zap, UserRound } from '@lucide/vue';
import PaginationBar from '@/components/ui/PaginationBar.vue';
import ConfirmModal from '@/components/ui/ConfirmModal.vue';
import { api, getErrorMessage } from '@/services/api';
import { useToastStore } from '@/stores/toast.store';
import { CRON_JOB_LABELS, CRON_STATUS_META, formatDateTime } from '@/utils/formatters';

const toast = useToastStore();

const logs = ref([]);
const pagination = ref(null);
const schedules = ref(null);
const loading = ref(true);
const filters = reactive({ job: '', status: '', trigger: '', page: 1 });
const expanded = ref('');

const toRun = ref(null);
const running = ref(false);

// Etiquetas legibles para el resumen numérico de cada ejecución.
const SUMMARY_LABELS = {
  eventsFound: 'Eventos',
  reportsGenerated: 'Reportes generados',
  reportsFailed: 'Reportes fallidos',
  emailsSent: 'Correos enviados',
  emailsFailed: 'Correos fallidos',
  remindersSent: 'Recordatorios enviados',
  remindersFailed: 'Recordatorios fallidos',
  alreadyClaimed: 'Ya enviados',
};

/**
 * Carga la programación de los cron jobs y una página del historial de
 * ejecuciones (CronLog) aplicando los filtros activos (tarea, estado, origen).
 */
async function load() {
  loading.value = true;
  try {
    const params = { page: filters.page, limit: 10 };
    ['job', 'status', 'trigger'].forEach((k) => {
      if (filters[k]) params[k] = filters[k];
    });
    const { data } = await api.get('/dashboard/cron-logs', { params });
    logs.value = data.data.items;
    pagination.value = data.data.pagination;
    schedules.value = data.data.schedules;
  } catch (err) {
    toast.error(getErrorMessage(err, 'No se pudo cargar el historial de cron jobs'));
  } finally {
    loading.value = false;
  }
}

// Reinicia a la primera página antes de volver a cargar con los filtros nuevos.
function search() {
  filters.page = 1;
  load();
}

/**
 * Dispara manualmente (fuera de su horario) el job seleccionado en `toRun`
 * y refresca el historial para mostrar la nueva ejecución (trigger: 'manual').
 */
async function runNow() {
  running.value = true;
  try {
    const { data } = await api.post(`/dashboard/cron-jobs/${toRun.value}/run`);
    toast.success(data.message);
    toRun.value = null;
    filters.page = 1;
    await load();
  } catch (err) {
    toast.error(getErrorMessage(err));
  } finally {
    running.value = false;
  }
}

// Filtra el resumen numérico de una ejecución a solo las claves que tienen etiqueta legible.
const summaryEntries = (log) => Object.entries(log.summary || {}).filter(([k]) => SUMMARY_LABELS[k]);

// Formatea una duración en milisegundos a texto legible (ms o segundos).
function duration(ms) {
  if (!ms) return '< 1 s';
  return ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(1)} s`;
}

onMounted(load);
</script>

<template>
  <div class="mt-6 space-y-5">
    <!-- Programación vigente -->
    <div v-if="schedules" class="grid gap-4 md:grid-cols-2">
      <div v-for="j in schedules.jobs" :key="j.job" class="card flex items-start justify-between gap-3 p-4">
        <div class="min-w-0">
          <p class="inline-flex items-center gap-1.5 text-sm font-bold text-slate-900">
            <Clock class="h-4 w-4 text-indigo-600" />
            {{ CRON_JOB_LABELS[j.job] || j.job }}
          </p>
          <p class="mt-1 text-xs text-slate-500">
            Expresión
            <code class="rounded bg-slate-100 px-1.5 py-0.5 font-mono font-semibold text-slate-800">{{ j.schedule }}</code>
            · {{ schedules.timezone }}
          </p>
          <p class="mt-0.5 text-xs" :class="schedules.enabled ? 'text-emerald-700' : 'text-rose-700'">
            {{ schedules.enabled ? 'Programada y activa' : 'Desactivada (CRON_ENABLED=false)' }}
          </p>
        </div>
        <button type="button" class="btn-secondary shrink-0 !px-3 !py-1.5 !text-xs" @click="toRun = j.job">
          <Play class="h-3.5 w-3.5" />
          Ejecutar ahora
        </button>
      </div>
    </div>

    <form class="card grid gap-3 p-4 sm:grid-cols-4" @submit.prevent="search">
      <select v-model="filters.job" class="input-field" aria-label="Tarea" @change="search">
        <option value="">Todas las tareas</option>
        <option v-for="(label, key) in CRON_JOB_LABELS" :key="key" :value="key">{{ label }}</option>
      </select>
      <select v-model="filters.status" class="input-field" aria-label="Estado" @change="search">
        <option value="">Todos los estados</option>
        <option v-for="(meta, key) in CRON_STATUS_META" :key="key" :value="key">{{ meta.label }}</option>
      </select>
      <select v-model="filters.trigger" class="input-field" aria-label="Origen" @change="search">
        <option value="">Automáticas y manuales</option>
        <option value="schedule">Solo automáticas</option>
        <option value="manual">Solo manuales</option>
      </select>
      <button type="button" class="btn-secondary" :disabled="loading" @click="load">
        <RefreshCw class="h-4 w-4" :class="loading ? 'animate-spin' : ''" />
        Actualizar
      </button>
    </form>

    <div class="card overflow-hidden">
      <div v-if="loading && !logs.length" class="flex justify-center py-16"><Loader2 class="h-7 w-7 animate-spin text-indigo-600" /></div>
      <p v-else-if="!logs.length" class="py-12 text-center text-sm text-slate-500">
        Aún no hay ejecuciones registradas. Las tareas dejan evidencia aquí cada vez que corren.
      </p>
      <ul v-else class="divide-y divide-slate-100">
        <li v-for="log in logs" :key="log._id" class="p-4 sm:p-5">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div class="min-w-0">
              <p class="text-sm font-bold text-slate-900">{{ CRON_JOB_LABELS[log.job] || log.job }}</p>
              <p class="text-xs text-slate-500">
                {{ formatDateTime(log.startedAt) }} · duración {{ duration(log.durationMs) }}
              </p>
            </div>
            <div class="flex items-center gap-2">
              <span
                class="inline-flex items-center gap-1 rounded-lg px-2.5 py-0.5 text-xs font-bold"
                :class="log.trigger === 'schedule' ? 'bg-sky-100 text-sky-800' : 'bg-slate-100 text-slate-700'"
              >
                <Zap v-if="log.trigger === 'schedule'" class="h-3 w-3" />
                <UserRound v-else class="h-3 w-3" />
                {{ log.trigger === 'schedule' ? 'Automática' : 'Manual' }}
              </span>
              <span class="rounded-lg px-2.5 py-0.5 text-xs font-bold" :class="(CRON_STATUS_META[log.status] || {}).classes">
                {{ (CRON_STATUS_META[log.status] || {}).label || log.status }}
              </span>
            </div>
          </div>

          <div v-if="summaryEntries(log).length" class="mt-3 flex flex-wrap gap-2">
            <span
              v-for="[key, value] in summaryEntries(log)"
              :key="key"
              class="rounded-lg bg-slate-50 px-2.5 py-1 text-xs text-slate-600"
            >
              {{ SUMMARY_LABELS[key] }}: <strong class="text-slate-900">{{ value }}</strong>
            </span>
          </div>

          <div v-if="log.errors?.length || log.message" class="mt-2">
            <button
              type="button"
              class="text-xs font-semibold text-rose-700 underline"
              @click="expanded = expanded === log._id ? '' : log._id"
            >
              {{ expanded === log._id ? 'Ocultar detalle' : `Ver detalle (${log.errors?.length || 0} errores)` }}
            </button>
            <div v-if="expanded === log._id" class="mt-2 space-y-1 rounded-xl bg-rose-50 p-3 text-xs text-rose-900">
              <p v-if="log.message" class="font-semibold">{{ log.message }}</p>
              <p v-for="(e, i) in log.errors" :key="i">• {{ e }}</p>
            </div>
          </div>
        </li>
      </ul>
    </div>

    <PaginationBar v-if="pagination" :pagination="pagination" @change="(p) => { filters.page = p; load(); }" />

    <ConfirmModal
      v-if="toRun"
      :title="`Ejecutar «${CRON_JOB_LABELS[toRun] || toRun}» ahora`"
      message="Se ejecutará la tarea de inmediato y quedará registrada como ejecución manual. Los correos y reportes que genere son reales."
      confirm-text="Ejecutar"
      :danger="false"
      :loading="running"
      @confirm="runNow"
      @cancel="toRun = null"
    />
  </div>
</template>
