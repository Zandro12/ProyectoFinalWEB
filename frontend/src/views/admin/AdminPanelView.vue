<script setup>
// Panel administrativo (solo rol 'admin', protegido por guard de ruta en router/index.js).
// Organiza 6 pestañas: estadísticas, eventos/reservaciones, moderación de reseñas,
// cron jobs, categorías (CRUD propio de este archivo) y usuarios/roles (CRUD propio de este archivo).
// Las pestañas de estadísticas/eventos/moderación/cron son componentes aparte que cargan sus propios datos.
import { computed, onMounted, reactive, ref } from 'vue';
import {
  Tag,
  Users,
  BarChart3,
  CalendarDays,
  ShieldAlert,
  Clock,
  Plus,
  Pencil,
  Trash2,
  Search,
  Loader2,
  CheckCircle2,
  XCircle,
} from '@lucide/vue';
import PaginationBar from '@/components/ui/PaginationBar.vue';
import AdminStatsTab from '@/components/admin/AdminStatsTab.vue';
import AdminEventsTab from '@/components/admin/AdminEventsTab.vue';
import AdminModerationTab from '@/components/admin/AdminModerationTab.vue';
import AdminCronTab from '@/components/admin/AdminCronTab.vue';
import { api, getErrorMessage } from '@/services/api';
import { useAuthStore } from '@/stores/auth.store';
import { useToastStore } from '@/stores/toast.store';
import { formatDateTime } from '@/utils/formatters';

const auth = useAuthStore();
const toast = useToastStore();

const activeTab = ref('stats'); // stats | events | moderation | cron | categories | users

// --- Categorías ---
const categories = ref([]);
const loadingCategories = ref(false);
const savingCategory = ref(false);
const editingCategoryId = ref(null);
const catForm = reactive({
  name: '',
  description: '',
  color: '#4f46e5',
  isActive: true,
});

// Limpia el formulario de categoría y sale del modo edición.
function resetCatForm() {
  editingCategoryId.value = null;
  catForm.name = '';
  catForm.description = '';
  catForm.color = '#4f46e5';
  catForm.isActive = true;
}

// Precarga el formulario con los datos de la categoría a editar.
function startEditCategory(cat) {
  editingCategoryId.value = cat._id;
  catForm.name = cat.name;
  catForm.description = cat.description || '';
  catForm.color = cat.color || '#4f46e5';
  catForm.isActive = cat.isActive;
}

// Trae todas las categorías (incluidas las inactivas) para la tabla de administración.
async function loadCategories() {
  loadingCategories.value = true;
  try {
    const { data } = await api.get('/categories', {
      params: { includeInactive: 'true', limit: 100 },
    });
    categories.value = data.data.items;
  } catch (err) {
    toast.error(getErrorMessage(err));
  } finally {
    loadingCategories.value = false;
  }
}

// Crea o actualiza una categoría según si hay un editingCategoryId activo.
async function saveCategory() {
  savingCategory.value = true;
  try {
    if (editingCategoryId.value) {
      await api.patch(`/categories/${editingCategoryId.value}`, catForm);
      toast.success('Categoría actualizada');
    } else {
      await api.post('/categories', catForm);
      toast.success('Categoría creada');
    }
    resetCatForm();
    await loadCategories();
  } catch (err) {
    toast.error(getErrorMessage(err));
  } finally {
    savingCategory.value = false;
  }
}

// Elimina una categoría tras confirmación nativa del navegador (window.confirm).
async function deleteCategory(cat) {
  if (!window.confirm(`¿Eliminar la categoría "${cat.name}"?`)) return;
  try {
    await api.delete(`/categories/${cat._id}`);
    toast.success('Categoría eliminada');
    await loadCategories();
  } catch (err) {
    toast.error(getErrorMessage(err));
  }
}

// --- Usuarios ---
const users = ref([]);
const userPagination = ref(null);
const loadingUsers = ref(false);
const userFilters = reactive({
  search: '',
  role: '',
  isActive: '',
  page: 1,
});

// Trae usuarios paginados aplicando los filtros de búsqueda/rol/estado activo.
async function loadUsers() {
  loadingUsers.value = true;
  try {
    const params = { page: userFilters.page, limit: 12 };
    if (userFilters.search) params.search = userFilters.search;
    if (userFilters.role) params.role = userFilters.role;
    if (userFilters.isActive !== '') params.isActive = userFilters.isActive;

    const { data } = await api.get('/users', { params });
    users.value = data.data.items;
    userPagination.value = data.data.pagination;
  } catch (err) {
    toast.error(getErrorMessage(err));
  } finally {
    loadingUsers.value = false;
  }
}

// Cambia el rol (RBAC) de un usuario vía PATCH /users/:id/role.
// Si falla, recarga la lista para revertir visualmente el cambio optimista del <select>.
async function handleRoleChange(u, newRole) {
  try {
    const { data } = await api.patch(`/users/${u._id}/role`, { role: newRole });
    u.role = data.data.user.role;
    toast.success(`Rol de ${u.name} actualizado a ${newRole}`);
  } catch (err) {
    toast.error(getErrorMessage(err));
    await loadUsers();
  }
}

// Activa o desactiva (soft-block) la cuenta de un usuario.
async function handleToggleUserStatus(u) {
  try {
    const { data } = await api.patch(`/users/${u._id}/status`, { isActive: !u.isActive });
    u.isActive = data.data.user.isActive;
    toast.info(data.message);
  } catch (err) {
    toast.error(getErrorMessage(err));
  }
}

// Definición de las pestañas del panel, con el conteo dinámico de categorías/usuarios en la etiqueta.
const tabs = computed(() => [
  { id: 'stats', label: 'Estadísticas', icon: BarChart3 },
  { id: 'events', label: 'Eventos y reservaciones', icon: CalendarDays },
  { id: 'moderation', label: 'Moderación', icon: ShieldAlert },
  { id: 'cron', label: 'Cron jobs', icon: Clock },
  { id: 'categories', label: `Categorías (${categories.value.length})`, icon: Tag },
  { id: 'users', label: `Usuarios y roles (${userPagination.value?.total ?? users.value.length})`, icon: Users },
]);

onMounted(() => {
  loadCategories();
  loadUsers();
});
</script>

<template>
  <div class="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
    <div>
      <h1 class="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
        Panel administrativo
      </h1>
      <p class="mt-1 text-sm text-slate-600">
        Estadísticas de la plataforma, eventos y reservaciones, moderación de comentarios, tareas programadas, categorías y usuarios.
      </p>
    </div>

    <!-- Pestañas -->
    <div class="mt-6 flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-white p-1 sm:inline-flex">
      <button
        v-for="tab in tabs"
        :key="tab.id"
        type="button"
        class="inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition"
        :class="
          activeTab === tab.id
            ? 'bg-indigo-600 text-white shadow-xs'
            : 'text-slate-600 hover:text-slate-900'
        "
        @click="activeTab = tab.id"
      >
        <component :is="tab.icon" class="h-4 w-4" />
        {{ tab.label }}
      </button>
    </div>

    <!-- Estadísticas, eventos y reservaciones, moderación y cron jobs (cada pestaña carga sus datos al abrirse) -->
    <AdminStatsTab v-if="activeTab === 'stats'" />
    <AdminEventsTab v-else-if="activeTab === 'events'" />
    <AdminModerationTab v-else-if="activeTab === 'moderation'" />
    <AdminCronTab v-else-if="activeTab === 'cron'" />

    <!-- TAB 1: CATEGORÍAS -->
    <div v-else-if="activeTab === 'categories'" class="mt-6 grid gap-6 lg:grid-cols-3">
      <form class="card h-fit space-y-4 p-6" @submit.prevent="saveCategory">
        <h2 class="text-base font-bold text-slate-900">
          {{ editingCategoryId ? 'Editar categoría' : 'Nueva categoría' }}
        </h2>

        <div>
          <label class="mb-1 block text-xs font-semibold text-slate-600">Nombre</label>
          <input
            v-model.trim="catForm.name"
            type="text"
            required
            minlength="2"
            maxlength="60"
            placeholder="Ej. Ciencia y Educación"
            class="input-field"
          />
        </div>

        <div>
          <label class="mb-1 block text-xs font-semibold text-slate-600">Descripción</label>
          <textarea
            v-model.trim="catForm.description"
            rows="3"
            maxlength="300"
            placeholder="Descripción breve..."
            class="input-field"
          ></textarea>
        </div>

        <div class="flex items-center justify-between gap-4">
          <div>
            <label class="mb-1 block text-xs font-semibold text-slate-600">Color distintivo</label>
            <input
              v-model="catForm.color"
              type="color"
              class="h-10 w-20 cursor-pointer rounded-lg border border-slate-300 p-1"
            />
          </div>

          <label class="mt-4 inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-700">
            <input
              v-model="catForm.isActive"
              type="checkbox"
              class="h-4 w-4 rounded border-slate-300 text-indigo-600"
            />
            Categoría activa
          </label>
        </div>

        <div class="flex gap-2 pt-2">
          <button type="submit" class="btn-primary flex-1" :disabled="savingCategory">
            <Plus v-if="!editingCategoryId" class="h-4 w-4" />
            {{ savingCategory ? 'Guardando...' : editingCategoryId ? 'Actualizar' : 'Crear categoría' }}
          </button>
          <button
            v-if="editingCategoryId"
            type="button"
            class="btn-secondary"
            @click="resetCatForm"
          >
            Cancelar
          </button>
        </div>
      </form>

      <div class="card overflow-hidden lg:col-span-2">
        <div v-if="loadingCategories" class="flex justify-center py-16">
          <Loader2 class="h-7 w-7 animate-spin text-indigo-600" />
        </div>

        <div v-else class="overflow-x-auto">
          <table class="min-w-full divide-y divide-slate-200 text-sm">
            <thead class="bg-slate-50 text-left text-xs font-bold tracking-wider text-slate-500 uppercase">
              <tr>
                <th class="px-5 py-3.5">Categoría</th>
                <th class="px-4 py-3.5">Slug</th>
                <th class="px-4 py-3.5">Estado</th>
                <th class="px-5 py-3.5 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 bg-white">
              <tr v-for="cat in categories" :key="cat._id" class="hover:bg-slate-50">
                <td class="px-5 py-3.5">
                  <div class="flex items-center gap-3">
                    <span
                      class="h-4 w-4 shrink-0 rounded-full"
                      :style="{ backgroundColor: cat.color || '#4f46e5' }"
                    ></span>
                    <div>
                      <p class="font-bold text-slate-900">{{ cat.name }}</p>
                      <p v-if="cat.description" class="line-clamp-1 text-xs text-slate-500">
                        {{ cat.description }}
                      </p>
                    </div>
                  </div>
                </td>
                <td class="px-4 py-3.5 font-mono text-xs text-slate-500">{{ cat.slug }}</td>
                <td class="px-4 py-3.5">
                  <span
                    class="rounded-lg px-2.5 py-0.5 text-xs font-bold"
                    :class="
                      cat.isActive
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-slate-200 text-slate-600'
                    "
                  >
                    {{ cat.isActive ? 'Activa' : 'Inactiva' }}
                  </span>
                </td>
                <td class="px-5 py-3.5 text-right">
                  <div class="inline-flex gap-1">
                    <button
                      type="button"
                      class="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-indigo-600"
                      title="Editar"
                      @click="startEditCategory(cat)"
                    >
                      <Pencil class="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      class="rounded-lg p-2 text-rose-600 hover:bg-rose-50"
                      title="Eliminar"
                      @click="deleteCategory(cat)"
                    >
                      <Trash2 class="h-4 w-4" />
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <!-- TAB 2: USUARIOS -->
    <div v-else class="mt-6 space-y-5">
      <form
        class="card grid gap-3 p-4 sm:grid-cols-4"
        @submit.prevent="
          userFilters.page = 1;
          loadUsers();
        "
      >
        <div class="relative sm:col-span-2">
          <Search class="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-slate-400" />
          <input
            v-model.trim="userFilters.search"
            type="text"
            placeholder="Buscar usuario por nombre o correo..."
            class="input-field !pl-10"
          />
        </div>

        <select
          v-model="userFilters.role"
          class="input-field"
          @change="
            userFilters.page = 1;
            loadUsers();
          "
        >
          <option value="">Todos los roles</option>
          <option value="admin">Administradores</option>
          <option value="organizer">Organizadores</option>
          <option value="attendee">Asistentes</option>
        </select>

        <select
          v-model="userFilters.isActive"
          class="input-field"
          @change="
            userFilters.page = 1;
            loadUsers();
          "
        >
          <option value="">Cualquier estado</option>
          <option value="true">Activos</option>
          <option value="false">Desactivados</option>
        </select>
      </form>

      <div class="card overflow-hidden">
        <div v-if="loadingUsers" class="flex justify-center py-16">
          <Loader2 class="h-7 w-7 animate-spin text-indigo-600" />
        </div>

        <div v-else class="overflow-x-auto">
          <table class="min-w-full divide-y divide-slate-200 text-sm">
            <thead class="bg-slate-50 text-left text-xs font-bold tracking-wider text-slate-500 uppercase">
              <tr>
                <th class="px-5 py-3.5">Usuario</th>
                <th class="px-4 py-3.5">Proveedor</th>
                <th class="px-4 py-3.5">Registro</th>
                <th class="px-4 py-3.5">Rol</th>
                <th class="px-4 py-3.5">Estado</th>
                <th class="px-5 py-3.5 text-right">Acceso</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 bg-white">
              <tr v-for="u in users" :key="u._id" class="hover:bg-slate-50">
                <td class="px-5 py-3.5">
                  <p class="font-bold text-slate-900">{{ u.name }}</p>
                  <p class="text-xs text-slate-500">{{ u.email }}</p>
                </td>

                <td class="px-4 py-3.5 text-xs capitalize text-slate-600">
                  {{ u.authProvider }}
                </td>

                <td class="px-4 py-3.5 whitespace-nowrap text-xs text-slate-500">
                  {{ formatDateTime(u.createdAt, { includeTime: false }) }}
                </td>

                <td class="px-4 py-3.5">
                  <select
                    :value="u.role"
                    :disabled="u._id === auth.user?._id"
                    class="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800 disabled:opacity-50"
                    @change="handleRoleChange(u, $event.target.value)"
                  >
                    <option value="attendee">Asistente</option>
                    <option value="organizer">Organizador</option>
                    <option value="admin">Administrador</option>
                  </select>
                </td>

                <td class="px-4 py-3.5">
                  <span
                    class="inline-flex items-center gap-1 rounded-lg px-2.5 py-0.5 text-xs font-bold"
                    :class="
                      u.isActive
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-rose-100 text-rose-800'
                    "
                  >
                    <CheckCircle2 v-if="u.isActive" class="h-3.5 w-3.5" />
                    <XCircle v-else class="h-3.5 w-3.5" />
                    {{ u.isActive ? 'Activo' : 'Bloqueado' }}
                  </span>
                </td>

                <td class="px-5 py-3.5 text-right">
                  <button
                    type="button"
                    class="btn-secondary !px-3 !py-1.5 !text-xs"
                    :disabled="u._id === auth.user?._id"
                    @click="handleToggleUserStatus(u)"
                  >
                    {{ u.isActive ? 'Desactivar' : 'Reactivar' }}
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <PaginationBar
        v-if="userPagination"
        :pagination="userPagination"
        @change="
          (p) => {
            userFilters.page = p;
            loadUsers();
          }
        "
      />
    </div>
  </div>
</template>
