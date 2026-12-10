<script setup>
// Formulario único para crear y editar eventos (modo determinado por si la
// ruta trae :id). La imagen de portada se sube directamente a Cloudflare R2
// a través de POST /uploads/image antes de guardar el evento.
import { computed, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ArrowLeft, UploadCloud, Save, Loader2, Trash2 } from '@lucide/vue';
import { api, getErrorMessage } from '@/services/api';
import { useToastStore } from '@/stores/toast.store';
import { toDatetimeLocalValue } from '@/utils/formatters';

const route = useRoute();
const router = useRouter();
const toast = useToastStore();

// El formulario está en modo edición si la ruta trae un :id (ej. /organizer/events/:id/edit).
const isEdit = computed(() => Boolean(route.params.id));
const categories = ref([]);
const loadingInit = ref(true);
const uploadingImage = ref(false);
const saving = ref(false);

const form = reactive({
  title: '',
  description: '',
  category: '',
  imageUrl: '',
  imageKey: '',
  location: '',
  modality: 'presencial',
  date: '',
  endDate: '',
  capacity: 50,
  price: 0,
  currency: 'CRC',
  status: 'published',
});

// Carga las categorías para el <select>, y si es edición precarga los datos
// del evento existente (convirtiendo las fechas ISO a formato datetime-local).
onMounted(async () => {
  try {
    const catRes = await api.get('/categories', { params: { limit: 100 } });
    categories.value = catRes.data.data.items;
    if (!isEdit.value && categories.value.length > 0) {
      form.category = categories.value[0]._id;
    }

    if (isEdit.value) {
      const { data } = await api.get(`/events/${route.params.id}`);
      const ev = data.data.event;
      form.title = ev.title;
      form.description = ev.description;
      form.category = ev.category?._id || ev.category;
      form.imageUrl = ev.imageUrl || '';
      form.imageKey = ev.imageKey || '';
      form.location = ev.location;
      form.modality = ev.modality || 'presencial';
      form.date = toDatetimeLocalValue(ev.date);
      form.endDate = toDatetimeLocalValue(ev.endDate);
      form.capacity = ev.capacity;
      form.price = ev.price;
      form.currency = ev.currency || 'CRC';
      form.status = ev.status;
    }
  } catch (err) {
    toast.error(getErrorMessage(err, 'No se pudo cargar la información del formulario'));
    router.push({ name: 'organizer-events' });
  } finally {
    loadingInit.value = false;
  }
});

// Sube la imagen seleccionada a Cloudflare R2 vía multipart/form-data y
// guarda la URL pública + la key del objeto (necesaria para poder reemplazarla/borrarla después).
async function handleFileSelect(e) {
  const file = e.target.files?.[0];
  if (!file) return;

  uploadingImage.value = true;
  try {
    const fd = new FormData();
    fd.append('image', file);
    const { data } = await api.post('/uploads/image', fd, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    form.imageUrl = data.data.url;
    form.imageKey = data.data.key;
    toast.success('Imagen subida a Cloudflare R2');
  } catch (err) {
    toast.error(getErrorMessage(err, 'No se pudo subir la imagen'));
  } finally {
    uploadingImage.value = false;
    e.target.value = '';
  }
}

// Quita la imagen seleccionada localmente (vuelve a mostrar la zona de carga).
function clearImage() {
  form.imageUrl = '';
  form.imageKey = '';
}

// Crea (POST /events) o actualiza (PATCH /events/:id) el evento. Al crear,
// además se envía el "status" elegido (publicar de una vez o guardar como borrador).
async function handleSubmit() {
  saving.value = true;
  try {
    const payload = {
      title: form.title,
      description: form.description,
      category: form.category,
      imageUrl: form.imageUrl,
      imageKey: form.imageKey,
      location: form.location,
      modality: form.modality,
      date: new Date(form.date).toISOString(),
      endDate: form.endDate ? new Date(form.endDate).toISOString() : null,
      capacity: Number(form.capacity),
      price: Number(form.price),
      currency: form.currency,
    };

    if (isEdit.value) {
      await api.patch(`/events/${route.params.id}`, payload);
      toast.success('Evento actualizado con éxito');
    } else {
      payload.status = form.status;
      await api.post('/events', payload);
      toast.success(
        form.status === 'published' ? '¡Evento creado y publicado!' : 'Evento guardado en borrador'
      );
    }
    router.push({ name: 'organizer-events' });
  } catch (err) {
    toast.error(getErrorMessage(err, 'Revisa los datos del evento'));
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <div class="mx-auto max-w-3xl px-4 py-10 sm:px-6">
    <RouterLink
      :to="{ name: 'organizer-events' }"
      class="mb-5 inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-indigo-600"
    >
      <ArrowLeft class="h-4 w-4" />
      Volver a mis eventos
    </RouterLink>

    <div v-if="loadingInit" class="flex justify-center py-20">
      <Loader2 class="h-8 w-8 animate-spin text-indigo-600" />
    </div>

    <div v-else class="card p-6 sm:p-8">
      <h1 class="text-2xl font-extrabold text-slate-900">
        {{ isEdit ? 'Editar evento' : 'Crear nuevo evento' }}
      </h1>
      <p class="mt-1 text-sm text-slate-600">
        Completa los detalles del evento. La imagen de portada se almacena directamente en Cloudflare R2.
      </p>

      <form class="mt-6 space-y-5" @submit.prevent="handleSubmit">
        <!-- Portada en Cloudflare R2 -->
        <div>
          <span class="mb-2 block text-sm font-medium text-slate-700">Imagen promocional</span>
          <div
            v-if="form.imageUrl"
            class="relative overflow-hidden rounded-2xl border border-slate-200"
          >
            <img :src="form.imageUrl" alt="Vista previa" class="aspect-16/9 w-full object-cover" />
            <button
              type="button"
              class="btn-danger absolute top-3 right-3 !px-3 !py-1.5 !text-xs"
              @click="clearImage"
            >
              <Trash2 class="h-3.5 w-3.5" />
              Quitar imagen
            </button>
          </div>

          <label
            v-else
            class="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 px-6 py-10 text-center transition hover:border-indigo-400 hover:bg-indigo-50/40"
          >
            <Loader2 v-if="uploadingImage" class="h-8 w-8 animate-spin text-indigo-600" />
            <UploadCloud v-else class="h-8 w-8 text-indigo-600" />
            <span class="mt-2 text-sm font-semibold text-slate-800">
              {{ uploadingImage ? 'Subiendo a Cloudflare R2...' : 'Haz clic para subir una imagen' }}
            </span>
            <span class="mt-1 text-xs text-slate-500">JPG, PNG, WEBP o GIF (máx. 5 MB)</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              class="hidden"
              :disabled="uploadingImage"
              @change="handleFileSelect"
            />
          </label>
        </div>

        <div class="grid gap-4 sm:grid-cols-3">
          <div class="sm:col-span-2">
            <label class="mb-1.5 block text-sm font-medium text-slate-700">Nombre del evento</label>
            <input
              v-model.trim="form.title"
              type="text"
              required
              minlength="3"
              maxlength="140"
              placeholder="Ej. Congreso de Inteligencia Artificial 2026"
              class="input-field"
            />
          </div>

          <div>
            <label class="mb-1.5 block text-sm font-medium text-slate-700">Categoría</label>
            <select v-model="form.category" required class="input-field">
              <option v-for="cat in categories" :key="cat._id" :value="cat._id">
                {{ cat.name }}
              </option>
            </select>
          </div>
        </div>

        <div>
          <label class="mb-1.5 block text-sm font-medium text-slate-700">Descripción</label>
          <textarea
            v-model.trim="form.description"
            rows="4"
            required
            minlength="10"
            maxlength="5000"
            placeholder="Describe la agenda, invitados, requisitos e información clave..."
            class="input-field"
          ></textarea>
        </div>

        <div class="grid gap-4 sm:grid-cols-3">
          <div class="sm:col-span-2">
            <label class="mb-1.5 block text-sm font-medium text-slate-700">Ubicación / Sede</label>
            <input
              v-model.trim="form.location"
              type="text"
              required
              minlength="3"
              maxlength="200"
              placeholder="Ej. Auditorio Nacional, San José"
              class="input-field"
            />
          </div>

          <div>
            <label class="mb-1.5 block text-sm font-medium text-slate-700">Modalidad</label>
            <select v-model="form.modality" class="input-field">
              <option value="presencial">Presencial</option>
              <option value="virtual">Virtual</option>
              <option value="hibrido">Híbrido</option>
            </select>
          </div>
        </div>

        <div class="grid gap-4 sm:grid-cols-2">
          <div>
            <label class="mb-1.5 block text-sm font-medium text-slate-700">Fecha y hora de inicio</label>
            <input v-model="form.date" type="datetime-local" required class="input-field" />
          </div>

          <div>
            <label class="mb-1.5 block text-sm font-medium text-slate-700">
              Fecha y hora de cierre (opcional)
            </label>
            <input v-model="form.endDate" type="datetime-local" class="input-field" />
          </div>
        </div>

        <div class="grid gap-4 sm:grid-cols-3">
          <div>
            <label class="mb-1.5 block text-sm font-medium text-slate-700">Capacidad máxima</label>
            <input
              v-model.number="form.capacity"
              type="number"
              min="1"
              max="100000"
              required
              class="input-field"
            />
          </div>

          <div>
            <label class="mb-1.5 block text-sm font-medium text-slate-700">
              Precio (0 = gratuito)
            </label>
            <input
              v-model.number="form.price"
              type="number"
              min="0"
              step="any"
              required
              class="input-field"
            />
          </div>

          <div>
            <label class="mb-1.5 block text-sm font-medium text-slate-700">Moneda</label>
            <select v-model="form.currency" class="input-field">
              <option value="CRC">Colones (CRC)</option>
              <option value="USD">Dólares (USD)</option>
            </select>
          </div>
        </div>

        <div v-if="!isEdit">
          <label class="mb-1.5 block text-sm font-medium text-slate-700">Estado inicial</label>
          <select v-model="form.status" class="input-field">
            <option value="published">Publicar inmediatamente</option>
            <option value="draft">Guardar como borrador</option>
          </select>
        </div>

        <div class="flex justify-end gap-3 border-t border-slate-100 pt-5">
          <RouterLink :to="{ name: 'organizer-events' }" class="btn-secondary">Cancelar</RouterLink>
          <button type="submit" class="btn-primary" :disabled="saving || uploadingImage">
            <Save class="h-4 w-4" />
            {{ saving ? 'Guardando...' : isEdit ? 'Guardar cambios' : 'Crear evento' }}
          </button>
        </div>
      </form>
    </div>
  </div>
</template>
