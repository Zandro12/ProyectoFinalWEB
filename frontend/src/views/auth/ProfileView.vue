<script setup>
// Vista de perfil de la sesión activa (cualquier rol autenticado). Permite
// editar nombre/avatar, cambiar contraseña (solo cuentas 'local') y cerrar
// todas las sesiones del usuario en todos sus dispositivos.
import { reactive, ref, watchEffect } from 'vue';
import { useRouter } from 'vue-router';
import { Save, KeyRound, LogOut, CheckCircle2, MailWarning } from '@lucide/vue';
import { useAuthStore } from '@/stores/auth.store';
import { useToastStore } from '@/stores/toast.store';
import { getErrorMessage } from '@/services/api';

const auth = useAuthStore();
const toast = useToastStore();
const router = useRouter();

const savingProfile = ref(false);
const savingPassword = ref(false);

const profileForm = reactive({
  name: '',
  avatar: '',
});

const passwordForm = reactive({
  currentPassword: '',
  newPassword: '',
});

// Sincroniza el formulario con los datos del usuario en el store cada vez
// que cambian (por ejemplo, tras recargar la página o refrescar el perfil).
watchEffect(() => {
  if (auth.user) {
    profileForm.name = auth.user.name || '';
    profileForm.avatar = auth.user.avatar || '';
  }
});

// Traduce el valor interno del rol (RBAC) a una etiqueta legible en español.
const roleNames = {
  admin: 'Administrador',
  organizer: 'Organizador',
  attendee: 'Asistente',
};

// Guarda nombre/avatar vía PATCH al perfil (delegado al store).
async function handleProfileSave() {
  savingProfile.value = true;
  try {
    await auth.updateProfile({
      name: profileForm.name,
      avatar: profileForm.avatar ? profileForm.avatar : null,
    });
    toast.success('Perfil actualizado correctamente');
  } catch (err) {
    toast.error(getErrorMessage(err));
  } finally {
    savingProfile.value = false;
  }
}

// Cambia la contraseña verificando la actual (cuentas locales); el backend
// revoca las demás sesiones activas al completar el cambio.
async function handlePasswordSave() {
  savingPassword.value = true;
  try {
    await auth.changePassword(passwordForm);
    passwordForm.currentPassword = '';
    passwordForm.newPassword = '';
    toast.success('Contraseña actualizada');
  } catch (err) {
    toast.error(getErrorMessage(err));
  } finally {
    savingPassword.value = false;
  }
}

// Revoca todos los refresh tokens del usuario (todos los dispositivos) y
// lo manda de vuelta a login, forzando un nuevo inicio de sesión en todos ellos.
async function handleLogoutAll() {
  await auth.logoutAll();
  toast.info('Se cerraron todas tus sesiones activas');
  router.push({ name: 'login' });
}
</script>

<template>
  <div v-if="auth.user" class="mx-auto max-w-4xl space-y-6 px-4 py-10 sm:px-6">
    <!-- Encabezado de cuenta -->
    <section class="card flex flex-col items-start justify-between gap-4 p-6 sm:flex-row sm:items-center">
      <div class="flex items-center gap-4">
        <img
          v-if="auth.user.avatar"
          :src="auth.user.avatar"
          :alt="auth.user.name"
          class="h-16 w-16 rounded-2xl object-cover ring-2 ring-indigo-100"
        />
        <div
          v-else
          class="flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-600 text-2xl font-bold text-white"
        >
          {{ auth.user.name?.charAt(0)?.toUpperCase() }}
        </div>

        <div>
          <h1 class="text-xl font-extrabold text-slate-900">{{ auth.user.name }}</h1>
          <p class="text-sm text-slate-500">{{ auth.user.email }}</p>
          <div class="mt-2 flex flex-wrap items-center gap-2">
            <span class="rounded-lg bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
              {{ roleNames[auth.user.role] || auth.user.role }}
            </span>
            <span
              v-if="auth.user.isEmailVerified"
              class="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700"
            >
              <CheckCircle2 class="h-3.5 w-3.5" /> Correo verificado
            </span>
            <span
              v-else
              class="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700"
            >
              <MailWarning class="h-3.5 w-3.5" /> Verificación pendiente
            </span>
          </div>
        </div>
      </div>

      <button type="button" class="btn-secondary" @click="handleLogoutAll">
        <LogOut class="h-4 w-4" />
        Cerrar todas mis sesiones
      </button>
    </section>

    <div class="grid gap-6 md:grid-cols-2">
      <!-- Datos personales -->
      <section class="card p-6">
        <h2 class="text-base font-bold text-slate-900">Información de perfil</h2>
        <p class="mt-1 text-xs text-slate-500">Actualiza tu nombre visible y foto de perfil.</p>

        <form class="mt-5 space-y-4" @submit.prevent="handleProfileSave">
          <div>
            <label class="mb-1.5 block text-sm font-medium text-slate-700">Nombre</label>
            <input
              v-model.trim="profileForm.name"
              type="text"
              required
              minlength="2"
              maxlength="80"
              class="input-field"
            />
          </div>

          <div>
            <label class="mb-1.5 block text-sm font-medium text-slate-700">URL de avatar (opcional)</label>
            <input
              v-model.trim="profileForm.avatar"
              type="url"
              placeholder="https://..."
              class="input-field"
            />
          </div>

          <button type="submit" class="btn-primary w-full" :disabled="savingProfile">
            <Save class="h-4 w-4" />
            {{ savingProfile ? 'Guardando...' : 'Guardar cambios' }}
          </button>
        </form>
      </section>

      <!-- Seguridad / Contraseña -->
      <section class="card p-6">
        <h2 class="text-base font-bold text-slate-900">Cambiar contraseña</h2>
        <p class="mt-1 text-xs text-slate-500">
          Al actualizarla se cerrarán las demás sesiones abiertas por seguridad.
        </p>

        <form class="mt-5 space-y-4" @submit.prevent="handlePasswordSave">
          <div v-if="auth.user.authProvider === 'local'">
            <label class="mb-1.5 block text-sm font-medium text-slate-700">Contraseña actual</label>
            <input
              v-model="passwordForm.currentPassword"
              type="password"
              required
              autocomplete="current-password"
              class="input-field"
            />
          </div>

          <div>
            <label class="mb-1.5 block text-sm font-medium text-slate-700">Nueva contraseña</label>
            <input
              v-model="passwordForm.newPassword"
              type="password"
              required
              minlength="8"
              autocomplete="new-password"
              placeholder="Mínimo 8 caracteres, letras y números"
              class="input-field"
            />
          </div>

          <button type="submit" class="btn-primary w-full" :disabled="savingPassword">
            <KeyRound class="h-4 w-4" />
            {{ savingPassword ? 'Actualizando...' : 'Actualizar contraseña' }}
          </button>
        </form>
      </section>
    </div>
  </div>
</template>
