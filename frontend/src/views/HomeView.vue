<script setup>
import { Sparkles, ShieldCheck, Ticket, CalendarSearch, ArrowRight } from '@lucide/vue';
import { useAuthStore } from '@/stores/auth.store';

const auth = useAuthStore();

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
    description: 'Publica eventos con imágenes en la nube, administra aforos y descarga reportes.',
  },
];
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

            <RouterLink
              v-if="!auth.isAuthenticated"
              :to="{ name: 'register' }"
              class="inline-flex items-center justify-center rounded-xl border border-white/20 bg-white/10 px-6 py-3 text-base font-semibold text-white backdrop-blur transition hover:bg-white/20"
            >
              Publicar mis eventos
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
