// Store global de notificaciones tipo "toast". Mantiene la lista de mensajes
// visibles y los auto-elimina pasado su tiempo de vida; lo renderiza
// ToastContainer.vue en cualquier parte de la app.
import { ref } from 'vue';
import { defineStore } from 'pinia';

let nextId = 1; // contador simple para id único de cada toast en memoria

export const useToastStore = defineStore('toast', () => {
  const items = ref([]);

  /** Agrega un toast a la lista y programa su auto-cierre tras `duration` ms (0 = no se auto-cierra). */
  function push(message, type = 'info', duration = 4200) {
    const id = nextId++;
    items.value.push({ id, message, type });
    if (duration > 0) {
      setTimeout(() => dismiss(id), duration);
    }
    return id;
  }

  /** Quita un toast de la lista por su id (manual o por el timeout de push). */
  function dismiss(id) {
    items.value = items.value.filter((t) => t.id !== id);
  }

  return {
    items,
    push,
    dismiss,
    // Atajos semánticos sobre push() para los tres tipos de mensaje más usados.
    success: (msg, ms) => push(msg, 'success', ms),
    error: (msg, ms) => push(msg, 'error', ms ?? 5500),
    info: (msg, ms) => push(msg, 'info', ms),
  };
});
