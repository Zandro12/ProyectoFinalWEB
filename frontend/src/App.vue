<!--
  Componente raíz de la aplicación. Define el layout global (navbar + contenido
  de la ruta activa + footer) y monta el contenedor global de notificaciones (toasts).
-->
<script setup>
import AppNavbar from '@/components/layout/AppNavbar.vue';
import AppFooter from '@/components/layout/AppFooter.vue';
import ToastContainer from '@/components/ui/ToastContainer.vue';
</script>

<template>
  <div class="flex min-h-screen flex-col">
    <AppNavbar />
    <main class="flex-1">
      <!-- Aquí se renderiza la vista correspondiente a la ruta activa del router -->
      <RouterView />
    </main>
    <AppFooter />
    <!-- Contenedor fijo que muestra los toasts emitidos desde cualquier parte de la app -->
    <ToastContainer />
  </div>
</template>
