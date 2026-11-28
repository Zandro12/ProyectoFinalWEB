import { createRouter, createWebHistory } from 'vue-router';
import { useAuthStore } from '@/stores/auth.store';
import { useToastStore } from '@/stores/toast.store';
import HomeView from '@/views/HomeView.vue';

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  scrollBehavior: () => ({ top: 0 }),
  routes: [
    {
      path: '/',
      name: 'home',
      component: HomeView,
    },
    {
      path: '/events',
      name: 'events',
      component: () => import('@/views/PlaceholderView.vue'),
      props: { title: 'Cartelera de eventos', subtitle: 'Próximo módulo de exploración y filtros.' },
    },
    // Autenticación y gestión de cuenta
    {
      path: '/login',
      name: 'login',
      meta: { guestOnly: true },
      component: () => import('@/views/auth/LoginView.vue'),
    },
    {
      path: '/register',
      name: 'register',
      meta: { guestOnly: true },
      component: () => import('@/views/auth/RegisterView.vue'),
    },
    {
      path: '/oauth/callback',
      name: 'oauth-callback',
      component: () => import('@/views/auth/OAuthCallbackView.vue'),
    },
    {
      path: '/verify-email',
      name: 'verify-email',
      component: () => import('@/views/auth/VerifyEmailView.vue'),
    },
    {
      path: '/forgot-password',
      name: 'forgot-password',
      meta: { guestOnly: true },
      component: () => import('@/views/auth/ForgotPasswordView.vue'),
    },
    {
      path: '/reset-password',
      name: 'reset-password',
      component: () => import('@/views/auth/ResetPasswordView.vue'),
    },
    {
      path: '/profile',
      name: 'profile',
      meta: { requiresAuth: true },
      component: () => import('@/views/auth/ProfileView.vue'),
    },
    // Módulos de eventos y administración (Commit 10)
    {
      path: '/organizer/events',
      name: 'organizer-events',
      meta: { requiresAuth: true, roles: ['organizer', 'admin'] },
      component: () => import('@/views/PlaceholderView.vue'),
      props: { title: 'Gestión de mis eventos' },
    },
    {
      path: '/admin',
      name: 'admin-panel',
      meta: { requiresAuth: true, roles: ['admin'] },
      component: () => import('@/views/PlaceholderView.vue'),
      props: { title: 'Panel administrativo' },
    },
    {
      path: '/:pathMatch(.*)*',
      name: 'not-found',
      component: () => import('@/views/NotFoundView.vue'),
    },
  ],
});

router.beforeEach(async (to) => {
  const auth = useAuthStore();
  if (!auth.initialized) {
    await auth.bootstrap();
  }

  if (to.meta.guestOnly && auth.isAuthenticated) {
    return { name: 'home' };
  }

  if (to.meta.requiresAuth && !auth.isAuthenticated) {
    return { name: 'login', query: { redirect: to.fullPath } };
  }

  if (to.meta.roles && !to.meta.roles.includes(auth.user?.role)) {
    const toast = useToastStore();
    toast.error('No tienes permisos para acceder a esa sección');
    return { name: 'home' };
  }

  return true;
});

export default router;
