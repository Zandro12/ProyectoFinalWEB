<script setup>
// Vista pública de inicio de sesión. Soporta login con correo/contraseña
// y con Google OAuth (GoogleAuthButton). Tras un login exitoso redirige a
// la ruta original que pedía autenticación (query "redirect") o a /events.
import { reactive, ref, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { Eye, EyeOff, LogIn, Mail, Lock } from '@lucide/vue';
import GoogleAuthButton from '@/components/auth/GoogleAuthButton.vue';
import { useAuthStore } from '@/stores/auth.store';
import { useToastStore } from '@/stores/toast.store';
import { getErrorMessage } from '@/services/api';

const auth = useAuthStore();
const toast = useToastStore();
const route = useRoute();
const router = useRouter();

const showPassword = ref(false);
const errorMsg = ref('');
const form = reactive({
  email: '',
  password: '',
});

// Si el usuario vuelve desde el flujo de OAuth con un error en la query string,
// se muestra un mensaje en vez de fallar silenciosamente.
onMounted(() => {
  if (route.query.oauth === 'error' || route.query.oauth === 'failed') {
    errorMsg.value = 'No se pudo completar el inicio de sesión con Google. Inténtalo de nuevo.';
  }
});

// Envía las credenciales al store de auth (que llama a POST /auth/login),
// y redirige a la ruta pedida originalmente o a la cartelera de eventos.
async function handleSubmit() {
  errorMsg.value = '';
  try {
    const user = await auth.login(form);
    toast.success(`¡Bienvenido de nuevo, ${user.name}!`);
    const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : null;
    router.push(redirect || { name: 'events' });
  } catch (err) {
    errorMsg.value = getErrorMessage(err, 'No se pudo iniciar sesión');
  }
}
</script>

<template>
  <div class="mx-auto flex min-h-[calc(100vh-9rem)] max-w-md flex-col justify-center px-4 py-12">
    <div class="card p-6 sm:p-8">
      <div class="text-center">
        <h1 class="text-2xl font-extrabold tracking-tight text-slate-900">Iniciar sesión</h1>
        <p class="mt-1.5 text-sm text-slate-600">
          Ingresa a tu cuenta de EventHub para reservar o gestionar tus eventos
        </p>
      </div>

      <div
        v-if="errorMsg"
        class="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800"
      >
        {{ errorMsg }}
      </div>

      <div class="mt-6">
        <GoogleAuthButton label="Continuar con Google" />
      </div>

      <div class="relative my-6">
        <div class="absolute inset-0 flex items-center">
          <div class="w-full border-t border-slate-200"></div>
        </div>
        <div class="relative flex justify-center text-xs uppercase">
          <span class="bg-white px-3 font-medium text-slate-400">o con tu correo</span>
        </div>
      </div>

      <form class="space-y-4" @submit.prevent="handleSubmit">
        <div>
          <label for="login-email" class="mb-1.5 block text-sm font-medium text-slate-700">
            Correo electrónico
          </label>
          <div class="relative">
            <Mail class="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-slate-400" />
            <input
              id="login-email"
              v-model.trim="form.email"
              type="email"
              required
              autocomplete="email"
              placeholder="tu@correo.com"
              class="input-field !pl-10"
            />
          </div>
        </div>

        <div>
          <div class="mb-1.5 flex items-center justify-between">
            <label for="login-password" class="text-sm font-medium text-slate-700">Contraseña</label>
            <RouterLink
              :to="{ name: 'forgot-password' }"
              class="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
            >
              ¿Olvidaste tu contraseña?
            </RouterLink>
          </div>
          <div class="relative">
            <Lock class="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-slate-400" />
            <input
              id="login-password"
              v-model="form.password"
              :type="showPassword ? 'text' : 'password'"
              required
              autocomplete="current-password"
              placeholder="••••••••"
              class="input-field !pr-10 !pl-10"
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

        <button type="submit" class="btn-primary w-full !py-2.5" :disabled="auth.loading">
          <LogIn class="h-4 w-4" />
          {{ auth.loading ? 'Ingresando...' : 'Iniciar sesión' }}
        </button>
      </form>

      <p class="mt-6 text-center text-sm text-slate-600">
        ¿Aún no tienes cuenta?
        <RouterLink :to="{ name: 'register' }" class="font-semibold text-indigo-600 hover:text-indigo-700">
          Regístrate gratis
        </RouterLink>
      </p>
    </div>
  </div>
</template>
