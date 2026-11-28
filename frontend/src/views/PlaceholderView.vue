<script setup>
defineProps({
  title: { type: String, required: true },
  subtitle: { type: String, default: '' },
});
</script>

<template>
  <div class="mx-auto max-w-3xl px-4 py-16 text-center">
    <h1 class="text-2xl font-bold text-slate-900">{{ title }}</h1>
    <p v-if="subtitle" class="mt-2 text-sm text-slate-600">{{ subtitle }}</p>
  </div>
</template>
