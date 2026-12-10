<script setup>
// Vista pública de registro. Permite crear una cuenta como 'attendee' u
// 'organizer' (el admin solo se crea por seed/consola). Valida la fortaleza
// de la contraseña en el cliente antes de llamar al backend.
import { computed, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { Eye, EyeOff, UserPlus, Ticket, Megaphone, Check } from '@lucide/vue';
import GoogleAuthButton from '@/components/auth/GoogleAuthButton.vue';
import { useAuthStore } from '@/stores/auth.store';
import { useToastStore } from '@/stores/toast.store';
import { getErrorMessage } from '@/services/api';

const auth = useAuthStore();
const toast = useToastStore();
const router = useRouter();

const showPassword = ref(false);
const errorMsg = ref('');

const form = reactive({
  name: '',
  email: '',
  password: '',
  role: 'attendee',
});

// Reglas de fortaleza de contraseña reflejadas en vivo en el checklist del template
// (mínimo 8 caracteres, al menos una letra y al menos un número).
const rules = computed(() => ({
  len: form.password.length >= 8,
  letter: /[A-Za-z]/.test(form.password),
  number: /\d/.test(form.password),
}));

const isPasswordValid = computed(() => rules.value.len && rules.value.letter && rules.value.number);

// Valida la contraseña en el cliente y llama a POST /auth/register vía el store.
// Redirige según el rol elegido: organizador va a su panel, asistente a la cartelera.
async function handleSubmit() {
  errorMsg.value = '';
  if (!isPasswordValid.value) {
    errorMsg.value = 'La contraseña debe cumplir todos los requisitos indicados.';
    return;
  }

  try {
    await auth.register(form);
    toast.success('¡Cuenta creada! Te enviamos un correo para verificar tu dirección.');
    router.push(form.role === 'organizer' ? { name: 'organizer-events' } : { name: 'events' });
  } catch (err) {
    errorMsg.value = getErrorMessage(err, 'No se pudo completar el registro');
  }
}
</script>

<template>
  <div class="mx-auto flex min-h-[calc(100vh-9rem)] max-w-lg flex-col justify-center px-4 py-12">
    <div class="card p-6 sm:p-8">
      <div class="text-center">
        <h1 class="text-2xl font-extrabold tracking-tight text-slate-900">Crear tu cuenta</h1>
        <p class="mt-1.5 text-sm text-slate-600">
          Únete a EventHub como asistente o como organizador de eventos
        </p>
      </div>

      <div
        v-if="errorMsg"
        class="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800"
      >
        {{ errorMsg }}
      </div>

      <div class="mt-6">
        <GoogleAuthButton label="Registrarse con Google" />
      </div>

      <div class="relative my-6">
        <div class="absolute inset-0 flex items-center">
          <div class="w-full border-t border-slate-200"></div>
        </div>
        <div class="relative flex justify-center text-xs uppercase">
          <span class="bg-white px-3 font-medium text-slate-400">o completa tus datos</span>
        </div>
      </div>

      <form class="space-y-4" @submit.prevent="handleSubmit">
        <!-- Selector de tipo de cuenta -->
        <div>
          <span class="mb-2 block text-sm font-medium text-slate-700">¿Cómo usarás EventHub?</span>
          <div class="grid grid-cols-2 gap-3">
            <button
              type="button"
              class="flex flex-col items-start gap-1 rounded-xl border p-3.5 text-left transition"
              :class="
                form.role === 'attendee'
                  ? 'border-indigo-600 bg-indigo-50/70 ring-2 ring-indigo-600/20'
                  : 'border-slate-200 hover:border-slate-300'
              "
              @click="form.role = 'attendee'"
            >
              <Ticket class="h-5 w-5 text-indigo-600" />
              <span class="text-sm font-bold text-slate-900">Asistente</span>
              <span class="text-xs text-slate-500">Reservar eventos y obtener entradas QR</span>
            </button>

            <button
              type="button"
              class="flex flex-col items-start gap-1 rounded-xl border p-3.5 text-left transition"
              :class="
                form.role === 'organizer'
                  ? 'border-indigo-600 bg-indigo-50/70 ring-2 ring-indigo-600/20'
                  : 'border-slate-200 hover:border-slate-300'
              "
              @click="form.role = 'organizer'"
            >
              <Megaphone class="h-5 w-5 text-indigo-600" />
              <span class="text-sm font-bold text-slate-900">Organizador</span>
              <span class="text-xs text-slate-500">Publicar y administrar mis propios eventos</span>
            </button>
          </div>
        </div>

        <div>
          <label for="reg-name" class="mb-1.5 block text-sm font-medium text-slate-700">
            Nombre completo o productora
          </label>
          <input
            id="reg-name"
            v-model.trim="form.name"
            type="text"
            required
            minlength="2"
            maxlength="80"
            placeholder="Ej. Alejandro Mora"
            class="input-field"
          />
        </div>

        <div>
          <label for="reg-email" class="mb-1.5 block text-sm font-medium text-slate-700">
            Correo electrónico
          </label>
          <input
            id="reg-email"
            v-model.trim="form.email"
            type="email"
            required
            autocomplete="email"
            placeholder="tu@correo.com"
            class="input-field"
          />
        </div>

        <div>
          <label for="reg-password" class="mb-1.5 block text-sm font-medium text-slate-700">
            Contraseña
          </label>
          <div class="relative">
            <input
              id="reg-password"
              v-model="form.password"
              :type="showPassword ? 'text' : 'password'"
              required
              autocomplete="new-password"
              placeholder="Mínimo 8 caracteres"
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

          <ul class="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs">
            <li
              class="inline-flex items-center gap-1"
              :class="rules.len ? 'font-medium text-emerald-700' : 'text-slate-500'"
            >
              <Check class="h-3.5 w-3.5" /> 8+ caracteres
            </li>
            <li
              class="inline-flex items-center gap-1"
              :class="rules.letter ? 'font-medium text-emerald-700' : 'text-slate-500'"
            >
              <Check class="h-3.5 w-3.5" /> Al menos 1 letra
            </li>
            <li
              class="inline-flex items-center gap-1"
              :class="rules.number ? 'font-medium text-emerald-700' : 'text-slate-500'"
            >
              <Check class="h-3.5 w-3.5" /> Al menos 1 número
            </li>
          </ul>
        </div>

        <button type="submit" class="btn-primary w-full !py-2.5" :disabled="auth.loading">
          <UserPlus class="h-4 w-4" />
          {{ auth.loading ? 'Creando cuenta...' : 'Crear cuenta' }}
        </button>
      </form>

      <p class="mt-6 text-center text-sm text-slate-600">
        ¿Ya tienes una cuenta?
        <RouterLink :to="{ name: 'login' }" class="font-semibold text-indigo-600 hover:text-indigo-700">
          Inicia sesión
        </RouterLink>
      </p>
    </div>
  </div>
</template>
