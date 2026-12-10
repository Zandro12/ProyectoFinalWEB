// Punto de entrada de la SPA: crea la instancia de Vue, registra Pinia (estado
// global) y Vue Router, y monta la app en el elemento #app del index.html.
import { createApp } from 'vue';
import { createPinia } from 'pinia';
import App from './App.vue';
import router from './router';
import './assets/main.css';

const app = createApp(App);

app.use(createPinia()); // store global (auth, toasts, etc.)
app.use(router); // navegación SPA + guards de autenticación/rol

app.mount('#app');
