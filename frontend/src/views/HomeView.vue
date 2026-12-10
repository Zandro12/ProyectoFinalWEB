<script setup>
// Vista pública de inicio (landing page). No requiere autenticación.
// Muestra el hero, categorías rápidas, próximos eventos destacados y
// un CTA que cambia según el rol de la sesión activa (visitante, admin u organizador).
import { onMounted, ref } from 'vue';
import { Sparkles, ShieldCheck, Ticket, CalendarSearch, ArrowRight } from '@lucide/vue';
import EventCard from '@/components/events/EventCard.vue';
import { api } from '@/services/api';
import { useAuthStore } from '@/stores/auth.store';

const auth = useAuthStore();

const featuredEvents = ref([]);
const categories = ref([]);
const loading = ref(true);

// Tarjetas estáticas de "pilares" del producto, mostradas al final de la página.
const highlights = [
  {
    icon: CalendarSearch,
    title: 'Descubre experiencias reales',
    description: 'Explora conciertos, tecnología, cultura y deportes filtrando por fecha, sede o precio.',
  },
  {
    icon: Ticket,
    title: 'Reservaciones y entradas QR',
    description: 'Obtén espacios confirmados al instante con control de cupos en tiempo real.',
  },
  {
    icon: ShieldCheck,
    title: 'Organiza con control total',
    description: 'Publica eventos con imágenes en Cloudflare R2, administra aforos y descarga reportes.',
  },
];

// Al montar la vista, carga en paralelo los 3 próximos eventos y las categorías
// para las secciones "Próximos eventos" y "Categorías rápidas".
onMounted(async () => {
  try {
    const [evRes, catRes] = await Promise.all([
      api.get('/events', { params: { limit: 3, upcoming: 'true', sortBy: 'date', sortOrder: 'asc' } }),
      api.get('/categories', { params: { limit: 12 } }),
    ]);
    featuredEvents.value = evRes.data?.data?.items || [];
    categories.value = catRes.data?.data?.items || [];
  } catch {
    // Si el backend no está encendido aún, el home igual renderiza sin fallar.
  } finally {
    loading.value = false;
  }
});
</script>

<template>
  <div>
    <!-- Hero -->
    <section class="relative overflow-hidden bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 py-20 text-white">
      <div class="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div class="max-w-3xl">
          <span
            class="inline-flex items-center gap-2 rounded-full border border-indigo-400/30 bg-indigo-500/10 px-3.5 py-1 text-xs font-semibold text-indigo-300"
          >
            <Sparkles class="h-3.5 w-3.5" />
            Plataforma Full Stack de Eventos
          </span>

          <h1 class="mt-6 text-4xl font-extrabold tracking-tight sm:text-5xl lg:text-6xl">
            Descubre, organiza y vive los mejores <span class="text-indigo-400">eventos</span>
          </h1>

          <p class="mt-5 max-w-2xl text-lg text-slate-300">
            Conecta con conferencias, conciertos, talleres y experiencias únicas, o publica tus propios
            eventos con administración profesional de cupos y entradas digitales.
          </p>

          <div class="mt-8 flex flex-wrap items-center gap-3">
            <RouterLink :to="{ name: 'events' }" class="btn-primary !px-6 !py-3 !text-base">
              Explorar cartelera
              <ArrowRight class="h-4 w-4" />
            </RouterLink>

            <!-- CTA secundario según el rol de la sesión activa:
                 sin sesión -> invita a registrarse; admin -> va a /admin;
                 organizador -> va a su panel de eventos. -->
            <RouterLink
              v-if="!auth.isAuthenticated"
              :to="{ name: 'register' }"
              class="inline-flex items-center justify-center rounded-xl border border-white/20 bg-white/10 px-6 py-3 text-base font-semibold text-white backdrop-blur transition hover:bg-white/20"
            >
              Publicar mis eventos
            </RouterLink>

            <RouterLink
              v-else-if="auth.isAdmin"
              :to="{ name: 'admin-panel' }"
              class="inline-flex items-center justify-center rounded-xl border border-white/20 bg-white/10 px-6 py-3 text-base font-semibold text-white backdrop-blur transition hover:bg-white/20"
            >
              Ir a mi panel de administrador
            </RouterLink>

            <RouterLink
              v-else-if="auth.canManageEvents"
              :to="{ name: 'organizer-events' }"
              class="inline-flex items-center justify-center rounded-xl border border-white/20 bg-white/10 px-6 py-3 text-base font-semibold text-white backdrop-blur transition hover:bg-white/20"
            >
              Ir a mi panel de organizador
            </RouterLink>
          </div>
        </div>
      </div>
    </section>

    <!-- Categorías rápidas -->
    <section v-if="categories.length" class="border-b border-slate-200 bg-white">
      <div class="mx-auto flex max-w-7xl items-center gap-2.5 overflow-x-auto px-4 py-4 sm:px-6 lg:px-8">
        <span class="shrink-0 text-xs font-bold tracking-wide text-slate-400 uppercase">Categorías:</span>
        <RouterLink
          v-for="cat in categories"
          :key="cat._id"
          :to="{ name: 'events', query: { category: cat.slug } }"
          class="inline-flex shrink-0 items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
        >
          <span class="h-2 w-2 rounded-full" :style="{ backgroundColor: cat.color || '#4f46e5' }"></span>
          {{ cat.name }}
        </RouterLink>
      </div>
    </section>

    <!-- Próximos eventos destacados -->
    <section v-if="featuredEvents.length" class="mx-auto max-w-7xl px-4 pt-14 sm:px-6 lg:px-8">
      <div class="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 class="text-2xl font-extrabold tracking-tight text-slate-900">Próximos eventos</h2>
          <p class="mt-1 text-sm text-slate-600">Experiencias activas listas para descubrir y reservar.</p>
        </div>
        <RouterLink :to="{ name: 'events' }" class="text-sm font-semibold text-indigo-600 hover:text-indigo-700">
          Ver toda la cartelera →
        </RouterLink>
      </div>

      <div class="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        <EventCard v-for="ev in featuredEvents" :key="ev._id" :event="ev" />
      </div>
    </section>

    <!-- Pilares -->
    <section class="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <div class="grid gap-6 md:grid-cols-3">
        <article v-for="item in highlights" :key="item.title" class="card p-6">
          <div class="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
            <component :is="item.icon" class="h-5 w-5" />
          </div>
          <h2 class="mt-4 text-lg font-bold text-slate-900">{{ item.title }}</h2>
          <p class="mt-2 text-sm leading-relaxed text-slate-600">{{ item.description }}</p>
        </article>
      </div>
    </section>
  </div>
</template>
