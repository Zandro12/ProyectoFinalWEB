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
    {
      path: '/login',
      name: 'login',
      meta: { guestOnly: true },
      component: () => import('@/views/PlaceholderView.vue'),
      props: { title: 'Iniciar sesión' },
    },
    {
      path: '/register',
      name: 'register',
      meta: { guestOnly: true },
      component: () => import('@/views/PlaceholderView.vue'),
      props: { title: 'Crear cuenta' },
    },
    {
      path: '/profile',
      name: 'profile',
      meta: { requiresAuth: true },
      component: () => import('@/views/PlaceholderView.vue'),
      props: { title: 'Mi perfil' },
    },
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
