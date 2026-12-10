<script setup>
// Vista pública para iniciar el flujo de recuperación de contraseña.
// Pide el correo y dispara el envío del enlace de un solo uso; el backend
// responde con el mismo mensaje exista o no la cuenta (para no filtrar información).
import { ref } from 'vue';
import { Mail, ArrowLeft, Send } from '@lucide/vue';
import { api, getErrorMessage } from '@/services/api';

const email = ref('');
const loading = ref(false);
const sent = ref(false);
const errorMsg = ref('');
const serverMessage = ref('');

// Solicita al backend el envío del correo de recuperación.
async function handleSubmit() {
  errorMsg.value = '';
  loading.value = true;
  try {
    const { data } = await api.post('/auth/forgot-password', { email: email.value });
    serverMessage.value = data.message;
    sent.value = true;
  } catch (err) {
    errorMsg.value = getErrorMessage(err, 'No se pudo procesar la solicitud');
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <div class="mx-auto flex min-h-[calc(100vh-9rem)] max-w-md flex-col justify-center px-4 py-12">
    <div class="card p-6 sm:p-8">
      <div class="text-center">
        <h1 class="text-2xl font-extrabold tracking-tight text-slate-900">Recuperar contraseña</h1>
        <p class="mt-1.5 text-sm text-slate-600">
          Te enviaremos un enlace seguro de un solo uso para restablecer tu acceso
        </p>
      </div>

      <div
        v-if="sent"
        class="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900"
      >
        <p class="font-semibold">Solicitud enviada</p>
        <p class="mt-1 text-emerald-800">{{ serverMessage }}</p>
        <p class="mt-2 text-xs text-emerald-700">
          Revisa tu bandeja principal y la carpeta de promociones o spam.
        </p>
      </div>

      <form v-else class="mt-6 space-y-4" @submit.prevent="handleSubmit">
        <div
          v-if="errorMsg"
          class="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800"
        >
          {{ errorMsg }}
        </div>

        <div>
          <label for="forgot-email" class="mb-1.5 block text-sm font-medium text-slate-700">
            Correo electrónico asociado a tu cuenta
          </label>
          <div class="relative">
            <Mail class="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-slate-400" />
            <input
              id="forgot-email"
              v-model.trim="email"
              type="email"
              required
              placeholder="tu@correo.com"
              class="input-field !pl-10"
            />
          </div>
        </div>

        <button type="submit" class="btn-primary w-full" :disabled="loading">
          <Send class="h-4 w-4" />
          {{ loading ? 'Enviando enlace...' : 'Enviar enlace de recuperación' }}
        </button>
      </form>

      <div class="mt-6 text-center">
        <RouterLink
          :to="{ name: 'login' }"
          class="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 hover:text-indigo-700"
        >
          <ArrowLeft class="h-4 w-4" />
          Volver a iniciar sesión
        </RouterLink>
      </div>
    </div>
  </div>
</template>
