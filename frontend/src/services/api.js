// Cliente HTTP central de la app: configura la instancia de axios usada por
// toda la SPA para hablar con el backend, maneja el access token JWT en
// memoria (nunca en localStorage) y renueva la sesión automáticamente usando
// el refresh token (cookie httpOnly) cuando el backend responde 401.
import axios from 'axios';

export const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';

// El access token vive solo en memoria de esta pestaña: se pierde al recargar
// la página (por diseño, para no exponerlo en localStorage/sessionStorage).
let accessToken = null;
let onSessionExpired = null;

/** Guarda en memoria el access token JWT devuelto por login/refresh. */
export function setAccessToken(token) {
  accessToken = token || null;
}

/** Devuelve el access token JWT actual (o null si no hay sesión). */
export function getAccessToken() {
  return accessToken;
}

/** Registra el callback a invocar cuando el refresh token también expira (fuerza logout). */
export function setSessionExpiredHandler(fn) {
  onSessionExpired = fn;
}

export const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true, // envía/recibe la cookie httpOnly del refresh token
  headers: {
    'Content-Type': 'application/json',
  },
});

// Interceptor de REQUEST: adjunta el access token actual como header
// Authorization en cada petición saliente (si hay sesión activa).
api.interceptors.request.use((config) => {
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }
  return config;
});

// Evita disparar varios refresh en paralelo: mientras uno está en curso, las
// demás peticiones que reciben 401 quedan en cola esperando el nuevo token.
let isRefreshing = false;
let pendingQueue = [];

/** Resuelve (o rechaza) todas las peticiones que esperaban el refresh en curso. */
function resolveQueue(error, token = null) {
  pendingQueue.forEach(({ resolve, reject }) => {
    if (error) reject(error);
    else resolve(token);
  });
  pendingQueue = [];
}

// Endpoints de auth que nunca deben disparar un intento de refresh (evita loops).
const SKIP_REFRESH_PATHS = ['/auth/login', '/auth/register', '/auth/refresh', '/auth/google'];

/**
 * Interceptor de RESPONSE: si una petición falla con 401 (access token
 * vencido) y no es uno de los endpoints de auth, intenta renovar la sesión
 * llamando a /auth/refresh (que usa la cookie httpOnly del refresh token).
 * Si el refresh tiene éxito, reintenta automáticamente la petición original
 * con el nuevo access token; si falla, cierra la sesión localmente.
 */
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config || {};
    const status = error.response?.status;
    const shouldSkip = SKIP_REFRESH_PATHS.some((p) => original.url?.includes(p));

    if (status === 401 && !original._retry && !shouldSkip) {
      if (isRefreshing) {
        // Ya hay un refresh en curso: encola esta petición y espera el token nuevo.
        return new Promise((resolve, reject) => {
          pendingQueue.push({ resolve, reject });
        }).then((newToken) => {
          original.headers.Authorization = `Bearer ${newToken}`;
          return api(original);
        });
      }

      original._retry = true;
      isRefreshing = true;

      try {
        const { data } = await axios.post(
          `${API_BASE_URL}/auth/refresh`,
          {},
          { withCredentials: true }
        );
        const newToken = data?.data?.accessToken;
        setAccessToken(newToken);
        resolveQueue(null, newToken);
        original.headers.Authorization = `Bearer ${newToken}`;
        return api(original); // reintenta la petición original ya con el token nuevo
      } catch (refreshError) {
        // El refresh token también expiró/es inválido: se fuerza cierre de sesión.
        setAccessToken(null);
        resolveQueue(refreshError, null);
        if (onSessionExpired) onSessionExpired();
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);

/**
 * Extrae un mensaje legible desde cualquier error de Axios/Zod.
 */
export function getErrorMessage(error, fallback = 'Ocurrió un error inesperado') {
  const resData = error?.response?.data;
  if (Array.isArray(resData?.errors) && resData.errors.length > 0) {
    return resData.errors.map((e) => e.message).join('. ');
  }
  return resData?.message || error?.message || fallback;
}
