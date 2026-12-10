<script setup>
// Vista intermedia de redirección tras el login con Google OAuth.
// El backend ya dejó la cookie httpOnly de refresh token; aquí solo se
// pide el access token (vía /auth/refresh) para completar la sesión en el store.
import { onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { Loader2 } from '@lucide/vue';
import { useAuthStore } from '@/stores/auth.store';
import { useToastStore } from '@/stores/toast.store';

const auth = useAuthStore();
const toast = useToastStore();
const router = useRouter();

// Llama a completeOAuthRedirect() (POST /auth/refresh) para obtener el access
// token y los datos del usuario, y redirige a la cartelera de eventos.
onMounted(async () => {
  try {
    const user = await auth.completeOAuthRedirect();
    toast.success(`Sesión iniciada como ${user.name}`);
    router.replace({ name: 'events' });
  } catch {
    toast.error('No se pudo completar la autenticación con Google');
    router.replace({ name: 'login', query: { oauth: 'failed' } });
  }
});
</script>

<template>
  <div class="flex min-h-[60vh] flex-col items-center justify-center gap-3 px-4 text-center">
    <Loader2 class="h-8 w-8 animate-spin text-indigo-600" />
    <p class="text-sm font-medium text-slate-600">Completando inicio de sesión con Google...</p>
  </div>
</template>
