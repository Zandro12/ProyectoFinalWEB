// Store global de autenticación (Pinia). Guarda el usuario autenticado y
// expone getters de rol (RBAC en el frontend) y acciones para todo el ciclo
// de vida de la sesión: login/registro, OAuth con Google, renovación
// silenciosa de sesión, logout y gestión del perfil propio.
import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import { api, API_BASE_URL, setAccessToken, setSessionExpiredHandler } from '@/services/api';

export const useAuthStore = defineStore('auth', () => {
  const user = ref(null); // usuario autenticado actual (null si no hay sesión)
  const initialized = ref(false); // true una vez que bootstrap() ya se ejecutó
  const loading = ref(false); // flag genérico de "operación de auth en curso"

  const isAuthenticated = computed(() => Boolean(user.value));
  // Getters de rol: la UI los usa para mostrar/ocultar enlaces y el router
  // los usa junto con meta.roles para proteger rutas (ver router/index.js).
  const isAdmin = computed(() => user.value?.role === 'admin');
  const isOrganizer = computed(() => user.value?.role === 'organizer');
  const isAttendee = computed(() => user.value?.role === 'attendee');
  // true para organizer Y admin: útil para mostrar funciones de gestión de
  // eventos a ambos roles (el admin también puede administrar eventos).
  const canManageEvents = computed(() => isOrganizer.value || isAdmin.value);

  /** Guarda en el store el usuario y el access token recibidos del backend. */
  function applySession(payload) {
    user.value = payload.user;
    setAccessToken(payload.accessToken);
  }

  /** Limpia el estado local de sesión (no revoca el refresh token en el backend). */
  function clearSession() {
    user.value = null;
    setAccessToken(null);
  }

  // Si el interceptor de axios detecta que el refresh token también expiró,
  // avisa aquí para cerrar la sesión local automáticamente.
  setSessionExpiredHandler(() => {
    clearSession();
  });

  // Restaura la sesión al recargar la página usando la cookie httpOnly de refresh token.
  // bootstrapPromise evita llamadas duplicadas si varias partes de la app
  // invocan bootstrap() casi al mismo tiempo (ej. varios guards de ruta).
  let bootstrapPromise = null;
  async function bootstrap() {
    if (initialized.value) return;
    if (bootstrapPromise) return bootstrapPromise;

    bootstrapPromise = (async () => {
      try {
        const { data } = await api.post('/auth/refresh');
        applySession(data.data);
      } catch {
        clearSession();
      } finally {
        initialized.value = true;
        bootstrapPromise = null;
      }
    })();

    return bootstrapPromise;
  }

  /** Crea una cuenta nueva (rol attendee por defecto) e inicia sesión con ella. */
  async function register(payload) {
    loading.value = true;
    try {
      const { data } = await api.post('/auth/register', payload);
      applySession(data.data);
      return data.data.user;
    } finally {
      loading.value = false;
    }
  }

  /** Inicia sesión con email/contraseña y guarda el usuario + access token. */
  async function login(payload) {
    loading.value = true;
    try {
      const { data } = await api.post('/auth/login', payload);
      applySession(data.data);
      return data.data.user;
    } finally {
      loading.value = false;
    }
  }

  /** Inicia sesión usando el credential (ID token) que devuelve el botón de Google Identity Services. */
  async function loginWithGoogleCredential(credential) {
    loading.value = true;
    try {
      const { data } = await api.post('/auth/google', { credential });
      applySession(data.data);
      return data.data.user;
    } finally {
      loading.value = false;
    }
  }

  /** Redirige el navegador al flujo OAuth de Google en el backend (login social). */
  function startGoogleRedirect() {
    window.location.href = `${API_BASE_URL}/auth/google`;
  }

  /** Al volver del callback de OAuth, el backend ya dejó la cookie de refresh; aquí se usa para obtener sesión. */
  async function completeOAuthRedirect() {
    const { data } = await api.post('/auth/refresh');
    applySession(data.data);
    return data.data.user;
  }

  /** Cierra la sesión actual (invalida el refresh token de este dispositivo en el backend). */
  async function logout() {
    try {
      await api.post('/auth/logout');
    } finally {
      clearSession();
    }
  }

  /** Cierra sesión en todos los dispositivos (invalida todos los refresh tokens del usuario). */
  async function logoutAll() {
    try {
      await api.post('/auth/logout-all');
    } finally {
      clearSession();
    }
  }

  /** Recarga los datos del usuario autenticado desde el backend. */
  async function fetchMe() {
    const { data } = await api.get('/auth/me');
    user.value = data.data.user;
    return user.value;
  }

  /** Actualiza datos del perfil (nombre, etc.) del usuario autenticado. */
  async function updateProfile(payload) {
    const { data } = await api.patch('/auth/me', payload);
    user.value = data.data.user;
    return user.value;
  }

  /** Cambia la contraseña y el backend devuelve una sesión nueva (nuevos tokens). */
  async function changePassword(payload) {
    const { data } = await api.post('/auth/change-password', payload);
    applySession(data.data);
    return data.data.user;
  }

  /** Solicita al backend reenviar el correo de verificación de cuenta. */
  async function resendVerification() {
    const { data } = await api.post('/auth/resend-verification');
    return data.message;
  }

  return {
    user,
    initialized,
    loading,
    isAuthenticated,
    isAdmin,
    isOrganizer,
    isAttendee,
    canManageEvents,
    bootstrap,
    register,
    login,
    loginWithGoogleCredential,
    startGoogleRedirect,
    completeOAuthRedirect,
    logout,
    logoutAll,
    fetchMe,
    updateProfile,
    changePassword,
    resendVerification,
    clearSession,
  };
});
