<script setup>
// Barra de navegación principal (fija arriba), visible en toda la app vía App.vue.
// Muestra enlaces distintos según el rol (attendee/organizer/admin) y el estado
// de autenticación, además de un menú responsive para móvil.
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  Calendar,
  Menu,
  X,
  LogOut,
  User,
  Shield,
  LayoutDashboard,
  MailWarning,
  Ticket,
  BarChart3,
} from '@lucide/vue';
import { useAuthStore } from '@/stores/auth.store';
import { useToastStore } from '@/stores/toast.store';
import { getErrorMessage } from '@/services/api';

const auth = useAuthStore();
const toast = useToastStore();
const router = useRouter();
const mobileOpen = ref(false);
const sendingVerification = ref(false);

const roleLabels = {
  admin: 'Administrador',
  organizer: 'Organizador',
  attendee: 'Asistente',
};

/** Cierra la sesión (revoca el refresh token en backend) y redirige al Home. */
async function handleLogout() {
  mobileOpen.value = false;
  await auth.logout();
  toast.info('Has cerrado sesión');
  router.push({ name: 'home' });
}

/** Reenvía el correo de verificación de cuenta al usuario autenticado. */
async function handleResendVerification() {
  sendingVerification.value = true;
  try {
    const msg = await auth.resendVerification();
    toast.success(msg);
  } catch (err) {
    toast.error(getErrorMessage(err));
  } finally {
    sendingVerification.value = false;
  }
}
</script>

<template>
  <header class="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
    <!-- Aviso de correo pendiente de verificación -->
    <div
      v-if="auth.isAuthenticated && !auth.user?.isEmailVerified"
      class="bg-amber-50 border-b border-amber-200 px-4 py-2 text-xs text-amber-900"
    >
      <div class="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
        <span class="inline-flex items-center gap-1.5 font-medium">
          <MailWarning class="h-4 w-4 text-amber-600" />
          Tu correo electrónico aún no está verificado. Revisa tu bandeja de entrada.
        </span>
        <button
          type="button"
          class="font-semibold text-amber-800 underline hover:text-amber-950 disabled:opacity-50"
          :disabled="sendingVerification"
          @click="handleResendVerification"
        >
          {{ sendingVerification ? 'Enviando...' : 'Reenviar enlace' }}
        </button>
      </div>
    </div>

    <nav class="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
      <!-- Marca -->
      <RouterLink
        :to="{ name: 'home' }"
        class="flex items-center gap-2.5 text-lg font-extrabold tracking-tight text-slate-900"
        @click="mobileOpen = false"
      >
        <span class="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-xs">
          <Calendar class="h-5 w-5" />
        </span>
        <span>Event<span class="text-indigo-600">Hub</span></span>
      </RouterLink>

      <!-- Navegación escritorio -->
      <div class="hidden items-center gap-1 md:flex">
        <RouterLink
          :to="{ name: 'events' }"
          class="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
          active-class="bg-indigo-50 text-indigo-700"
        >
          Explorar eventos
        </RouterLink>

        <RouterLink
          v-if="auth.canManageEvents"
          :to="{ name: 'organizer-events' }"
          class="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
          active-class="bg-indigo-50 text-indigo-700"
        >
          <LayoutDashboard class="h-4 w-4" />
          Mis eventos
        </RouterLink>

        <RouterLink
          v-if="auth.isAttendee"
          :to="{ name: 'my-reservations' }"
          class="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
          active-class="bg-indigo-50 text-indigo-700"
        >
          <Ticket class="h-4 w-4" />
          Mis reservaciones
        </RouterLink>

        <RouterLink
          v-if="auth.canManageEvents"
          :to="{ name: 'organizer-dashboard' }"
          class="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
          active-class="bg-indigo-50 text-indigo-700"
        >
          <BarChart3 class="h-4 w-4" />
          Dashboard
        </RouterLink>

        <RouterLink
          v-if="auth.isAdmin"
          :to="{ name: 'admin-panel' }"
          class="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
          active-class="bg-indigo-50 text-indigo-700"
        >
          <Shield class="h-4 w-4" />
          Administración
        </RouterLink>
      </div>

      <!-- Acciones usuario escritorio -->
      <div class="hidden items-center gap-3 md:flex">
        <template v-if="!auth.isAuthenticated">
          <RouterLink :to="{ name: 'login' }" class="btn-secondary !py-2">Iniciar sesión</RouterLink>
          <RouterLink :to="{ name: 'register' }" class="btn-primary !py-2">Crear cuenta</RouterLink>
        </template>

        <template v-else>
          <RouterLink
            :to="{ name: 'profile' }"
            class="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm transition hover:bg-slate-100"
          >
            <User class="h-4 w-4 text-indigo-600" />
            <span class="max-w-36 truncate font-semibold text-slate-800">{{ auth.user.name }}</span>
            <span class="rounded-md bg-indigo-100 px-2 py-0.5 text-xs font-semibold text-indigo-700">
              {{ roleLabels[auth.user.role] || auth.user.role }}
            </span>
          </RouterLink>

          <button
            type="button"
            class="btn-secondary !px-3 !py-2"
            title="Cerrar sesión"
            @click="handleLogout"
          >
            <LogOut class="h-4 w-4" />
          </button>
        </template>
      </div>

      <!-- Botón móvil -->
      <button
        type="button"
        class="inline-flex items-center justify-center rounded-xl p-2 text-slate-600 hover:bg-slate-100 md:hidden"
        @click="mobileOpen = !mobileOpen"
      >
        <X v-if="mobileOpen" class="h-6 w-6" />
        <Menu v-else class="h-6 w-6" />
      </button>
    </nav>

    <!-- Menú móvil -->
    <div v-if="mobileOpen" class="border-t border-slate-200 bg-white px-4 pt-3 pb-5 md:hidden">
      <div class="flex flex-col gap-1.5">
        <RouterLink
          :to="{ name: 'events' }"
          class="rounded-xl px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
          @click="mobileOpen = false"
        >
          Explorar eventos
        </RouterLink>

        <RouterLink
          v-if="auth.canManageEvents"
          :to="{ name: 'organizer-events' }"
          class="rounded-xl px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
          @click="mobileOpen = false"
        >
          Mis eventos (Organizador)
        </RouterLink>

        <RouterLink
          v-if="auth.isAttendee"
          :to="{ name: 'my-reservations' }"
          class="rounded-xl px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
          @click="mobileOpen = false"
        >
          Mis reservaciones y entradas
        </RouterLink>

        <RouterLink
          v-if="auth.canManageEvents"
          :to="{ name: 'organizer-dashboard' }"
          class="rounded-xl px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
          @click="mobileOpen = false"
        >
          Dashboard del organizador
        </RouterLink>

        <RouterLink
          v-if="auth.isAdmin"
          :to="{ name: 'admin-panel' }"
          class="rounded-xl px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
          @click="mobileOpen = false"
        >
          Administración
        </RouterLink>

        <template v-if="auth.isAuthenticated">
          <RouterLink
            :to="{ name: 'profile' }"
            class="rounded-xl px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
            @click="mobileOpen = false"
          >
            Mi perfil ({{ roleLabels[auth.user.role] }})
          </RouterLink>
          <button
            type="button"
            class="mt-2 btn-secondary w-full justify-center"
            @click="handleLogout"
          >
            <LogOut class="h-4 w-4" />
            Cerrar sesión
          </button>
        </template>

        <div v-else class="mt-3 grid grid-cols-2 gap-2">
          <RouterLink :to="{ name: 'login' }" class="btn-secondary" @click="mobileOpen = false">
            Iniciar sesión
          </RouterLink>
          <RouterLink :to="{ name: 'register' }" class="btn-primary" @click="mobileOpen = false">
            Crear cuenta
          </RouterLink>
        </div>
      </div>
    </div>
  </header>
</template>
