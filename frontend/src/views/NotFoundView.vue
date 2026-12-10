<script setup>
// Vista 404: se renderiza cuando el router no encuentra ninguna ruta
// coincidente (catch-all). Accesible para cualquier rol.
import { ArrowLeft } from '@lucide/vue';
</script>

<template>
  <div class="mx-auto flex max-w-lg flex-col items-center px-4 py-24 text-center">
    <p class="text-sm font-bold tracking-wider text-indigo-600 uppercase">Error 404</p>
    <h1 class="mt-2 text-3xl font-extrabold text-slate-900">Página no encontrada</h1>
    <p class="mt-3 text-sm text-slate-600">
      La ruta que intentas abrir no existe o fue movida dentro de EventHub.
    </p>
    <RouterLink :to="{ name: 'home' }" class="btn-primary mt-6">
      <ArrowLeft class="h-4 w-4" />
      Volver al inicio
    </RouterLink>
  </div>
</template>
