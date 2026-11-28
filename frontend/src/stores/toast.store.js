import { ref } from 'vue';
import { defineStore } from 'pinia';

let nextId = 1;

export const useToastStore = defineStore('toast', () => {
  const items = ref([]);

  function push(message, type = 'info', duration = 4200) {
    const id = nextId++;
    items.value.push({ id, message, type });
    if (duration > 0) {
      setTimeout(() => dismiss(id), duration);
    }
    return id;
  }

  function dismiss(id) {
    items.value = items.value.filter((t) => t.id !== id);
  }

  return {
    items,
    push,
    dismiss,
    success: (msg, ms) => push(msg, 'success', ms),
    error: (msg, ms) => push(msg, 'error', ms ?? 5500),
    info: (msg, ms) => push(msg, 'info', ms),
  };
});
