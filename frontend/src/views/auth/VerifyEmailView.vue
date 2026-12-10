<script setup>
// Vista a la que llega el usuario desde el enlace del correo de verificación
// (?token=...). Confirma el correo automáticamente al montar la vista.
import { onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { CheckCircle2, XCircle, Loader2 } from '@lucide/vue';
import { api, getErrorMessage } from '@/services/api';
import { useAuthStore } from '@/stores/auth.store';

const route = useRoute();
const auth = useAuthStore();

const status = ref('loading'); // loading | success | error
const message = ref('Verificando tu enlace de confirmación...');

// Toma el token de la URL y lo envía a POST /auth/verify-email.
// Si el usuario ya tiene sesión activa, refresca sus datos (fetchMe) para
// que isEmailVerified se actualice sin necesidad de volver a iniciar sesión.
onMounted(async () => {
  const token = String(route.query.token || '').trim();
  if (!token) {
    status.value = 'error';
    message.value = 'El enlace de verificación no contiene un token válido.';
    return;
  }

  try {
    const { data } = await api.post('/auth/verify-email', { token });
    status.value = 'success';
    message.value = data.message || '¡Tu correo electrónico quedó verificado!';
    if (auth.isAuthenticated) {
      await auth.fetchMe();
    }
  } catch (err) {
    status.value = 'error';
    message.value = getErrorMessage(err, 'El enlace expiró o ya fue utilizado.');
  }
});
</script>

<template>
  <div class="mx-auto flex min-h-[calc(100vh-9rem)] max-w-md flex-col justify-center px-4 py-12">
    <div class="card p-8 text-center">
      <Loader2 v-if="status === 'loading'" class="mx-auto h-12 w-12 animate-spin text-indigo-600" />
      <CheckCircle2 v-else-if="status === 'success'" class="mx-auto h-12 w-12 text-emerald-600" />
      <XCircle v-else class="mx-auto h-12 w-12 text-rose-600" />

      <h1 class="mt-4 text-xl font-extrabold text-slate-900">
        {{
          status === 'loading'
            ? 'Verificando correo'
            : status === 'success'
              ? 'Correo confirmado'
              : 'No se pudo verificar'
        }}
      </h1>

      <p class="mt-2 text-sm text-slate-600">{{ message }}</p>

      <div v-if="status !== 'loading'" class="mt-6">
        <RouterLink
          :to="auth.isAuthenticated ? { name: 'events' } : { name: 'login' }"
          class="btn-primary w-full"
        >
          {{ auth.isAuthenticated ? 'Ir a eventos' : 'Iniciar sesión' }}
        </RouterLink>
      </div>
    </div>
  </div>
</template>
