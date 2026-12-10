<script setup>
// Panel del Dashboard de Organizador para generar y descargar reportes (PDF/CSV)
// de un evento propio. La generación delega en un Cloudflare Worker serverless
// que arma el archivo y lo almacena en un bucket R2; la descarga usa una URL
// firmada temporal que expone ese Worker, en vez de servir el archivo directamente.
import { onMounted, reactive, ref, watch } from 'vue';
import { FileText, Download, Loader2, FileSpreadsheet } from '@lucide/vue';
import PaginationBar from '@/components/ui/PaginationBar.vue';
import { api, getErrorMessage } from '@/services/api';
import { useToastStore } from '@/stores/toast.store';
import { formatBytes, formatDateTime } from '@/utils/formatters';

const props = defineProps({
  // Eventos del organizador: [{ _id, title }]
  events: { type: Array, default: () => [] },
});

const toast = useToastStore();

const eventId = ref('');
const format = ref('pdf');
const generating = ref(false);
const reports = ref([]);
const pagination = ref(null);
const loading = ref(true);
const downloadingId = ref('');
const page = ref(1);

// Selecciona el primer evento disponible cuando llegan los datos.
watch(
  () => props.events,
  (list) => {
    if (!eventId.value && list.length) eventId.value = list[0]._id;
  },
  { immediate: true }
);

/** Carga una página del historial de reportes ya generados por este organizador. */
async function loadReports() {
  loading.value = true;
  try {
    const { data } = await api.get('/reports/mine', { params: { page: page.value, limit: 5 } });
    reports.value = data.data.items;
    pagination.value = data.data.pagination;
  } catch (err) {
    toast.error(getErrorMessage(err, 'No se pudieron cargar los reportes'));
  } finally {
    loading.value = false;
  }
}

// Abre la URL firmada de descarga en una pestaña nueva (sin exponer `window.opener`).
function openUrl(url) {
  window.open(url, '_blank', 'noopener');
}

/**
 * Pide al backend generar un reporte (PDF o CSV) del evento seleccionado.
 * El backend delega la generación real al Cloudflare Worker, que guarda el
 * archivo en R2 y devuelve una URL de descarga temporal.
 */
async function generate() {
  if (!eventId.value) {
    toast.error('Selecciona un evento');
    return;
  }
  generating.value = true;
  try {
    const { data } = await api.post(`/reports/events/${eventId.value}`, { format: format.value });
    toast.success('Reporte generado. Se guardó en Cloudflare R2.');
    if (data.data.downloadUrl) openUrl(data.data.downloadUrl);
    page.value = 1;
    await loadReports();
  } catch (err) {
    toast.error(getErrorMessage(err, 'No se pudo generar el reporte'));
  } finally {
    generating.value = false;
  }
}

/** Obtiene una nueva URL de descarga firmada para un reporte ya generado y la abre. */
async function download(report) {
  downloadingId.value = report._id;
  try {
    const { data } = await api.get(`/reports/${report._id}/download`);
    openUrl(data.data.downloadUrl);
  } catch (err) {
    toast.error(getErrorMessage(err, 'No se pudo obtener el enlace de descarga'));
  } finally {
    downloadingId.value = '';
  }
}

onMounted(loadReports);
</script>

<template>
  <section class="card p-5 sm:p-6" aria-labelledby="reports-title">
    <div class="flex items-center gap-2">
      <FileText class="h-5 w-5 text-indigo-600" />
      <h2 id="reports-title" class="text-sm font-bold tracking-wide text-slate-900 uppercase">
        Reportes PDF / CSV
      </h2>
    </div>
    <p class="mt-1 text-xs text-slate-500">
      Un Cloudflare Worker genera el archivo y lo guarda en R2. La descarga usa un enlace temporal firmado.
    </p>

    <form class="mt-4 grid gap-3 sm:grid-cols-4" @submit.prevent="generate">
      <select v-model="eventId" class="input-field sm:col-span-2" aria-label="Evento del reporte">
        <option v-if="!events.length" value="" disabled>Sin eventos</option>
        <option v-for="ev in events" :key="ev._id" :value="ev._id">{{ ev.title }}</option>
      </select>
      <select v-model="format" class="input-field" aria-label="Formato">
        <option value="pdf">PDF</option>
        <option value="csv">CSV (Excel)</option>
      </select>
      <button type="submit" class="btn-primary" :disabled="generating || !eventId">
        <Loader2 v-if="generating" class="h-4 w-4 animate-spin" />
        <FileText v-else class="h-4 w-4" />
        {{ generating ? 'Generando...' : 'Generar' }}
      </button>
    </form>

    <div v-if="loading" class="flex justify-center py-8">
      <Loader2 class="h-6 w-6 animate-spin text-indigo-600" />
    </div>

    <p v-else-if="!reports.length" class="mt-5 rounded-xl bg-slate-50 p-4 text-center text-sm text-slate-500">
      Aún no se han generado reportes.
    </p>

    <ul v-else class="mt-5 divide-y divide-slate-100">
      <li v-for="r in reports" :key="r._id" class="flex flex-wrap items-center justify-between gap-3 py-3">
        <div class="flex min-w-0 items-center gap-3">
          <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
            <FileSpreadsheet v-if="r.format === 'csv'" class="h-5 w-5" />
            <FileText v-else class="h-5 w-5" />
          </span>
          <div class="min-w-0">
            <p class="truncate text-sm font-bold text-slate-900">{{ r.event?.title || 'Evento' }}</p>
            <p class="text-xs text-slate-500">
              {{ r.format.toUpperCase() }} · {{ formatBytes(r.size) }} · {{ formatDateTime(r.generatedAt) }}
              <span
                class="ml-1 rounded-md px-1.5 py-0.5 text-[10px] font-bold"
                :class="r.source === 'cron' ? 'bg-sky-100 text-sky-800' : 'bg-slate-100 text-slate-600'"
              >
                {{ r.source === 'cron' ? 'Automático' : 'Manual' }}
              </span>
            </p>
          </div>
        </div>
        <button type="button" class="btn-secondary !py-1.5 !text-xs" :disabled="downloadingId === r._id" @click="download(r)">
          <Loader2 v-if="downloadingId === r._id" class="h-4 w-4 animate-spin" />
          <Download v-else class="h-4 w-4" />
          Descargar
        </button>
      </li>
    </ul>

    <PaginationBar
      v-if="pagination"
      :pagination="pagination"
      @change="
        (p) => {
          page = p;
          loadReports();
        }
      "
    />
  </section>
</template>
