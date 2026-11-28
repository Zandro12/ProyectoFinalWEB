import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import { api, API_BASE_URL, setAccessToken, setSessionExpiredHandler } from '@/services/api';

export const useAuthStore = defineStore('auth', () => {
  const user = ref(null);
  const initialized = ref(false);
  const loading = ref(false);

  const isAuthenticated = computed(() => Boolean(user.value));
  const isAdmin = computed(() => user.value?.role === 'admin');
  const isOrganizer = computed(() => user.value?.role === 'organizer');
  const isAttendee = computed(() => user.value?.role === 'attendee');
  const canManageEvents = computed(() => isOrganizer.value || isAdmin.value);

  function applySession(payload) {
    user.value = payload.user;
    setAccessToken(payload.accessToken);
  }

  function clearSession() {
    user.value = null;
    setAccessToken(null);
  }

  setSessionExpiredHandler(() => {
    clearSession();
  });

  // Restaura la sesión al recargar la página usando la cookie httpOnly de refresh token.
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

  function startGoogleRedirect() {
    window.location.href = `${API_BASE_URL}/auth/google`;
  }

  async function completeOAuthRedirect() {
    const { data } = await api.post('/auth/refresh');
    applySession(data.data);
    return data.data.user;
  }

  async function logout() {
    try {
      await api.post('/auth/logout');
    } finally {
      clearSession();
    }
  }

  async function logoutAll() {
    try {
      await api.post('/auth/logout-all');
    } finally {
      clearSession();
    }
  }

  async function fetchMe() {
    const { data } = await api.get('/auth/me');
    user.value = data.data.user;
    return user.value;
  }

  async function updateProfile(payload) {
    const { data } = await api.patch('/auth/me', payload);
    user.value = data.data.user;
    return user.value;
  }

  async function changePassword(payload) {
    const { data } = await api.post('/auth/change-password', payload);
    applySession(data.data);
    return data.data.user;
  }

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
