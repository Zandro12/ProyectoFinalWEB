# EventHub

Plataforma web para la organización de eventos presenciales y digitales, diseñada para centralizar el ciclo completo desde la publicación de actividades hasta el control de acceso y el seguimiento post-evento.

El sistema resuelve dos problemas habituales en la gestión de eventos independientes y corporativos: la sobreventa de cupos cuando ocurren registros simultáneos y la dispersión entre herramientas de difusión, registro de asistentes y reportería operativa.

## Equipo
- **Alejandro** (Commits 1–10: Arquitectura base, Autenticación/OAuth/Seguridad, RBAC, Categorías, Usuarios, Eventos, Cloudflare R2, SPA Vue 3 + Swagger)
- **Anthony** (Commits 11–20: Reservaciones atómicas, Entradas QR, Reseñas, Dashboards, Cloudflare Worker de reportes, Cron jobs, Testing y Despliegue)

## Demo desplegada

- Frontend (Vercel): https://eventhub-frontend-pink.vercel.app

## Qué permite hacer

- **Descubrimiento y catálogo**: exploración de eventos por categoría, fecha y modalidad, con fichas visuales y estado de disponibilidad en tiempo real.
- **Reservación con control estricto de cupo**: asignación garantizada de lugares y liberación inmediata de aforo ante cancelaciones.
- **Boletería digital verificable**: emisión de entradas individuales con código QR verificable para agilizar el ingreso en puerta.
- **Gestión por perfil**: paneles diferenciados para asistentes, organizadores de eventos y administración general de la plataforma.
- **Seguimiento y reputación**: sistema de valoraciones posteriores al evento con herramientas de moderación y métricas agregadas.
- **Reportería ejecutiva**: generación bajo demanda de reportes consolidados de asistencia y desempeño en formatos exportables (PDF y CSV).

`Vue 3` · `Tailwind CSS` · `Node.js` · `Express` · `MongoDB` · `Cloudflare R2 & Workers`

## Stack tecnológico

| Capa | Tecnología |
|---|---|
| Frontend | Vue 3 (`<script setup>`), Vite, Pinia, Vue Router, Axios, Tailwind CSS v4 |
| Backend | Node.js, Express 5, Mongoose 9, JWT (access + refresh rotativo), bcryptjs, Zod 4, Swagger UI, node-cron |
| Base de datos | MongoDB Atlas |
| Correos | Resend |
| Almacenamiento | Cloudflare R2 (compatible con S3) |
| Serverless / API Gateway | Cloudflare Workers (reportes PDF/CSV) |
| Pruebas | Jest + Supertest + mongodb-memory-server |

## Documentación

- [Arquitectura y servicios externos](docs/arquitectura.md)
- [Base de datos: diagrama ER, índices y concurrencia](docs/base-de-datos.md)
- [Guía de evidencias y defensa](docs/guia-evidencias-y-defensa.md)
- API interactiva: `http://localhost:4000/api/docs` (JSON en `/api/openapi.json`)

## Ejecución local

### 1. Variables de entorno

Copia los valores de `.env.example` hacia:
- `backend/.env`: MongoDB Atlas, secretos JWT, Resend, Google OAuth, Cloudflare R2, `REPORTS_WORKER_URL` / `REPORTS_WORKER_TOKEN` y `CRON_*`.
- `frontend/.env`: `VITE_API_URL=http://localhost:4000/api` y `VITE_GOOGLE_CLIENT_ID`.
- `serverless/.dev.vars` (solo para probar el Worker en local): `REPORTS_WORKER_TOKEN=...` (ver `serverless/.dev.vars.example`).

| Variable | Descripción |
|---|---|
| `MONGODB_URI` | Cadena de conexión de MongoDB Atlas |
| `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` | Secretos de los tokens (largos y aleatorios) |
| `TICKET_SECRET` | Firma de los QR (opcional; si falta se usa `JWT_ACCESS_SECRET`) |
| `CLIENT_URL` | URL del frontend (CORS y enlaces de los correos) |
| `GOOGLE_*` | Credenciales de Google OAuth 2.0 |
| `RESEND_API_KEY`, `MAIL_FROM` | Envío de correos |
| `R2_*` | Cuenta, llaves, bucket y URL pública de Cloudflare R2 |
| `REPORTS_WORKER_URL`, `REPORTS_WORKER_TOKEN` | URL del Worker y token compartido |
| `CRON_ENABLED`, `CRON_TIMEZONE`, `CRON_REPORTS_SCHEDULE`, `CRON_REMINDERS_SCHEDULE`, `CRON_REPORT_FORMAT`, `CRON_REMINDER_HOURS` | Tareas programadas |

### 2. Backend (`http://localhost:4000`)
```bash
cd backend
npm install
npm run seed   # Crea categorías base, eventos demo y cuentas admin/organizador
npm run dev
```
- Salud de la API: `http://localhost:4000/api/health`
- Documentación interactiva Swagger/OpenAPI: `http://localhost:4000/api/docs`

### 3. Frontend (`http://localhost:5173`)
```bash
cd frontend
npm install
npm run dev
```

### 4. Worker de reportes en local (opcional)
```bash
cd serverless
npm install
cp .dev.vars.example .dev.vars      # define REPORTS_WORKER_TOKEN
npx wrangler dev --local            # http://localhost:8787
```
Luego en `backend/.env`: `REPORTS_WORKER_URL=http://localhost:8787` y el mismo `REPORTS_WORKER_TOKEN`.

### Cuentas demo (creadas por `npm run seed`)
| Rol | Correo | Contraseña |
|---|---|---|
| Administrador | `admin@eventhub.local` | `AdminEventHub123` |
| Organizador | `organizador@eventhub.local` | `OrgEventHub123` |

## Pruebas
```bash
cd backend
npm install
npm test               # toda la suite
npm run test:coverage  # con cobertura
```
- Usan una base MongoDB **en memoria** (`mongodb-memory-server`, descarga un binario la primera vez). Para usar un MongoDB propio define `TEST_MONGODB_URI`.
- No requieren credenciales de Resend, R2 ni Cloudflare: el correo se omite y el Worker real se ejecuta con un R2 simulado.
- Cubren autenticación, RBAC, validaciones Zod (400), reservaciones y cancelaciones, entradas QR, reseñas, dashboards, reportes, cron jobs, el Worker y la **concurrencia** (varios usuarios compitiendo por el último cupo: exactamente 1 obtiene `201`, el resto `409` y `availableSpots` queda en 0).

## Despliegue

Orden recomendado: **Worker → Backend → Frontend**, porque cada pieza necesita la URL de la anterior.

### 1. Cloudflare Worker (reportes)
1. Crea el bucket en Cloudflare → R2 con el mismo nombre de `bucket_name` en `serverless/wrangler.toml` (por defecto `eventhub`).
2. Desde `serverless/`:
   ```bash
   npm install
   npx wrangler login
   npx wrangler secret put REPORTS_WORKER_TOKEN
   npx wrangler deploy
   ```
3. Comprueba `https://eventhub-reports.<tu-subdominio>.workers.dev/health` → `{"status":"ok"...}`.
4. Guarda esa URL y el token: son `REPORTS_WORKER_URL` y `REPORTS_WORKER_TOKEN` del backend.

### 2. Backend en Render
1. En Render: **New → Blueprint** y selecciona el repositorio (usa `render.yaml`), o crea un *Web Service* con Root Directory `backend`, Build `npm ci --omit=dev` y Start `npm start`.
2. Completa las variables marcadas en el panel (ver tabla de arriba). `CLIENT_URL` será la URL del frontend desplegado y `GOOGLE_CALLBACK_URL` debe ser `https://<tu-api>.onrender.com/api/auth/google/callback`.
3. En MongoDB Atlas permite la IP de Render (Network Access) y en Google Cloud agrega la URL de callback y el origen del frontend.
4. Verifica `https://<tu-api>.onrender.com/api/health` y `/api/docs`.

### 3. Frontend en Vercel
1. **Add New → Project**, importa el repositorio y define **Root Directory = `frontend`** (Vite se detecta solo).
2. Variables: `VITE_API_URL=https://<tu-api>.onrender.com/api` y `VITE_GOOGLE_CLIENT_ID`.
3. `frontend/vercel.json` reescribe todas las rutas a `index.html` (SPA).
4. Copia la URL final en `CLIENT_URL` del backend.

## Declaración de uso de IA

Se utilizaron herramientas de inteligencia artificial como apoyo durante el desarrollo; los integrantes del equipo revisan, validan y comprenden las decisiones técnicas y el código implementado.
