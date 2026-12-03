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
    // Exploración pública de eventos
    {
      path: '/events',
      name: 'events',
      component: () => import('@/views/events/EventsListView.vue'),
    },
    {
      path: '/events/:slug',
      name: 'event-detail',
      component: () => import('@/views/events/EventDetailView.vue'),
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
    // Panel de organizador
    {
      path: '/organizer/events',
      name: 'organizer-events',
      meta: { requiresAuth: true, roles: ['organizer', 'admin'] },
      component: () => import('@/views/organizer/OrganizerEventsView.vue'),
    },
    {
      path: '/organizer/events/new',
      name: 'organizer-event-new',
      meta: { requiresAuth: true, roles: ['organizer', 'admin'] },
      component: () => import('@/views/organizer/EventFormView.vue'),
    },
    {
      path: '/organizer/events/:id/edit',
      name: 'organizer-event-edit',
      meta: { requiresAuth: true, roles: ['organizer', 'admin'] },
      component: () => import('@/views/organizer/EventFormView.vue'),
    },
    // Reservaciones y entradas del asistente
    {
      path: '/my-reservations',
      name: 'my-reservations',
      meta: { requiresAuth: true },
      component: () => import('@/views/reservations/MyReservationsView.vue'),
    },
    // Dashboard del organizador (estadísticas, validador de entradas QR y reportes)
    {
      path: '/organizer/dashboard',
      name: 'organizer-dashboard',
      meta: { requiresAuth: true, roles: ['organizer', 'admin'] },
      component: () => import('@/views/organizer/OrganizerDashboardView.vue'),
    },
    // Panel administrativo
    {
      path: '/admin',
      name: 'admin-panel',
      meta: { requiresAuth: true, roles: ['admin'] },
      component: () => import('@/views/admin/AdminPanelView.vue'),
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
