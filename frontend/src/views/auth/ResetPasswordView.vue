<script setup>
// Vista pública a la que llega el usuario desde el enlace del correo de
// recuperación (?token=...). Pide la nueva contraseña, valida su fortaleza
// y que coincida con la confirmación, y llama a POST /auth/reset-password.
import { computed, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { KeyRound, Eye, EyeOff, Check } from '@lucide/vue';
import { api, getErrorMessage } from '@/services/api';
import { useAuthStore } from '@/stores/auth.store';
import { useToastStore } from '@/stores/toast.store';

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const toast = useToastStore();

// Token de un solo uso extraído de la query string del enlace recibido por correo.
const token = computed(() => String(route.query.token || '').trim());
const showPassword = ref(false);
const loading = ref(false);
const errorMsg = ref('');

const form = reactive({
  password: '',
  confirmPassword: '',
});

// Reglas de fortaleza + coincidencia entre contraseña y su confirmación,
// reflejadas en vivo en el checklist del template.
const rules = computed(() => ({
  len: form.password.length >= 8,
  letter: /[A-Za-z]/.test(form.password),
  number: /\d/.test(form.password),
  match: form.password.length > 0 && form.password === form.confirmPassword,
}));

// Valida en el cliente y envía el token + nueva contraseña al backend.
// Al tener éxito limpia la sesión local (el backend ya revocó las sesiones existentes)
// y redirige a login para que el usuario entre con su nueva contraseña.
async function handleSubmit() {
  errorMsg.value = '';
  if (!rules.value.len || !rules.value.letter || !rules.value.number) {
    errorMsg.value = 'La nueva contraseña no cumple los requisitos de seguridad.';
    return;
  }
  if (!rules.value.match) {
    errorMsg.value = 'Las contraseñas no coinciden.';
    return;
  }

  loading.value = true;
  try {
    const { data } = await api.post('/auth/reset-password', {
      token: token.value,
      password: form.password,
    });
    auth.clearSession();
    toast.success(data.message || 'Contraseña restablecida con éxito');
    router.push({ name: 'login' });
  } catch (err) {
    errorMsg.value = getErrorMessage(err, 'El enlace es inválido o ya expiró');
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <div class="mx-auto flex min-h-[calc(100vh-9rem)] max-w-md flex-col justify-center px-4 py-12">
    <div class="card p-6 sm:p-8">
      <div class="text-center">
        <h1 class="text-2xl font-extrabold tracking-tight text-slate-900">Nueva contraseña</h1>
        <p class="mt-1.5 text-sm text-slate-600">
          Define una contraseña segura para recuperar el acceso a tu cuenta
        </p>
      </div>

      <div
        v-if="!token"
        class="mt-6 rounded-xl border border-rose-200 bg-rose-50 p-4 text-center text-sm text-rose-800"
      >
        <p class="font-semibold">Enlace incompleto</p>
        <p class="mt-1">Solicita un nuevo enlace desde la página de recuperación.</p>
        <RouterLink :to="{ name: 'forgot-password' }" class="btn-primary mt-4 w-full">
          Solicitar nuevo enlace
        </RouterLink>
      </div>

      <form v-else class="mt-6 space-y-4" @submit.prevent="handleSubmit">
        <div
          v-if="errorMsg"
          class="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800"
        >
          {{ errorMsg }}
        </div>

        <div>
          <label for="reset-pass" class="mb-1.5 block text-sm font-medium text-slate-700">
            Nueva contraseña
          </label>
          <div class="relative">
            <input
              id="reset-pass"
              v-model="form.password"
              :type="showPassword ? 'text' : 'password'"
              required
              autocomplete="new-password"
              class="input-field !pr-10"
            />
            <button
              type="button"
              class="absolute top-2.5 right-3 text-slate-400 hover:text-slate-600"
              @click="showPassword = !showPassword"
            >
              <EyeOff v-if="showPassword" class="h-4 w-4" />
              <Eye v-else class="h-4 w-4" />
            </button>
          </div>
        </div>

        <div>
          <label for="reset-confirm" class="mb-1.5 block text-sm font-medium text-slate-700">
            Confirmar contraseña
          </label>
          <input
            id="reset-confirm"
            v-model="form.confirmPassword"
            :type="showPassword ? 'text' : 'password'"
            required
            autocomplete="new-password"
            class="input-field"
          />
        </div>

        <ul class="space-y-1 text-xs">
          <li :class="rules.len ? 'font-medium text-emerald-700' : 'text-slate-500'" class="flex items-center gap-1.5">
            <Check class="h-3.5 w-3.5" /> Al menos 8 caracteres
          </li>
          <li :class="rules.letter && rules.number ? 'font-medium text-emerald-700' : 'text-slate-500'" class="flex items-center gap-1.5">
            <Check class="h-3.5 w-3.5" /> Incluye letras y números
          </li>
          <li :class="rules.match ? 'font-medium text-emerald-700' : 'text-slate-500'" class="flex items-center gap-1.5">
            <Check class="h-3.5 w-3.5" /> Ambas contraseñas coinciden
          </li>
        </ul>

        <button type="submit" class="btn-primary w-full" :disabled="loading">
          <KeyRound class="h-4 w-4" />
          {{ loading ? 'Guardando...' : 'Restablecer contraseña' }}
        </button>
      </form>
    </div>
  </div>
</template>
