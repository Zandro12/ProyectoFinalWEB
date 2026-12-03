# EventHub

Plataforma Full Stack de gestión de eventos y reservaciones (Proyecto Final – Web II).

## Equipo
- **Alejandro** (Commits 1–10: Arquitectura base, Autenticación/OAuth/Seguridad, RBAC, Categorías, Usuarios, Eventos, Cloudflare R2, SPA Vue 3 + Swagger)
- **Anthony** (Commits 11–20: Reservaciones atómicas, Entradas QR, Reseñas, Dashboards, Cloudflare Worker de reportes, Cron jobs, Testing y Despliegue)

## Stack Tecnológico
| Capa | Tecnología |
|---|---|
| Frontend | Vue 3 (`<script setup>`), Vite, Pinia, Vue Router, Axios, Tailwind CSS v4 |
| Backend | Node.js 22, Express 5, Mongoose 9, JWT (access + refresh rotativo), bcryptjs, Zod 4, Swagger UI, node-cron |
| Base de datos | MongoDB Atlas |
| Correos | Resend |
| Almacenamiento | Cloudflare R2 (compatible con S3) |
| Serverless / API Gateway | Cloudflare Workers (reportes PDF/CSV) |
| Pruebas | Jest 30 + Supertest + mongodb-memory-server |

## Funcionalidades
- Autenticación con email/contraseña y Google OAuth 2.0, refresh token rotativo en cookie `httpOnly`, verificación de correo y recuperación de contraseña.
- Roles `attendee`, `organizer` y `admin` (RBAC) con verificación de propiedad de los recursos.
- Eventos con imágenes en R2, categorías, búsqueda, filtros y paginación.
- **Reservaciones atómicas** (sin sobreventa), cancelación con devolución de cupos y **entradas con QR firmado** (HMAC) validables en puerta.
- Reseñas con promedio calculado por agregación y moderación del administrador.
- Dashboards del organizador y del administrador.
- **Cloudflare Worker** que genera reportes PDF/CSV en R2 y **cron jobs** (reporte diario y recordatorios) con evidencia en base de datos.
- API documentada con OpenAPI en `/api/docs`.

## Arquitectura del Repositorio
```text
ProyectoFinalWEB/
├─ backend/
│  ├─ src/
│  │  ├─ config/        Variables de entorno, conexión MongoDB y OpenAPI
│  │  ├─ controllers/   Controladores HTTP desacoplados
│  │  ├─ jobs/          Scheduler de tareas programadas (node-cron)
│  │  ├─ middlewares/   authenticate, authorize (RBAC), validate (Zod), rateLimiter, upload, errorHandler
│  │  ├─ models/        User, Session, AuthToken, Category, Event, Reservation, Ticket, Review, Report, CronLog
│  │  ├─ repositories/  Acceso a datos y operaciones atómicas
│  │  ├─ routes/        /auth, /categories, /users, /events, /reservations, /tickets, /reviews, /dashboard, /reports, /uploads, /docs
│  │  ├─ services/      Lógica de negocio, OAuth, Resend, R2, reportes y cron
│  │  ├─ utils/         AppError, tokens, QR firmado, paginación, plantillas de correo y seed
│  │  └─ validators/    Esquemas Zod de entrada
│  └─ tests/            unit/, integration/, worker/, helpers/ y setup/
├─ frontend/            SPA Vue 3 (components, views, stores, services, router)
├─ serverless/          Cloudflare Worker de reportes (PDF/CSV → R2)
├─ docs/                Arquitectura, base de datos y guía de evidencias
├─ render.yaml          Despliegue del backend en Render
└─ .env.example         Todas las variables de entorno
```

## Documentación
- [Arquitectura y servicios externos](docs/arquitectura.md)
- [Base de datos: diagrama ER, índices y concurrencia](docs/base-de-datos.md)
- [Guía de evidencias y defensa](docs/guia-evidencias-y-defensa.md)
- API interactiva: `http://localhost:4000/api/docs` (JSON en `/api/openapi.json`)

## Ejecución Local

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
npm run seed   # Crea 6 categorías base, 3 eventos demo y cuentas admin/organizador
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

### Cuentas Demo (creadas por `npm run seed`)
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
   npx wrangler login                      # abre el navegador para autorizar
   npx wrangler secret put REPORTS_WORKER_TOKEN   # pega un token largo y aleatorio
   npx wrangler deploy                     # imprime https://eventhub-reports.<subdominio>.workers.dev
   ```
3. Comprueba `https://eventhub-reports.<subdominio>.workers.dev/health` → `{"status":"ok"...}`.
4. Guarda esa URL y el token: son `REPORTS_WORKER_URL` y `REPORTS_WORKER_TOKEN` del backend.

### 2. Backend en Render
1. En Render: **New → Blueprint** y selecciona el repositorio (usa `render.yaml`), o crea un *Web Service* con Root Directory `backend`, Build `npm ci --omit=dev` y Start `npm start`.
2. Completa las variables marcadas en el panel (ver tabla de arriba). `CLIENT_URL` será la URL del frontend desplegado y `GOOGLE_CALLBACK_URL` debe ser `https://<tu-api>.onrender.com/api/auth/google/callback`.
3. En MongoDB Atlas permite la IP de Render (Network Access) y en Google Cloud agrega la URL de callback y el origen del frontend.
4. Verifica `https://<tu-api>.onrender.com/api/health` y `/api/docs`.

> El plan gratuito de Render duerme el servicio tras un periodo sin tráfico; los cron jobs solo se ejecutan mientras está activo. Para la demostración conviene usar un plan que no se duerma o ejecutar las tareas manualmente desde el panel de administración.

### 3. Frontend en Vercel
1. **Add New → Project**, importa el repositorio y define **Root Directory = `frontend`** (Vite se detecta solo).
2. Variables: `VITE_API_URL=https://<tu-api>.onrender.com/api` y `VITE_GOOGLE_CLIENT_ID`.
3. `frontend/vercel.json` reescribe todas las rutas a `index.html` (SPA). Para Netlify o Cloudflare Pages se incluye `frontend/public/_redirects`.
4. Copia la URL final en `CLIENT_URL` del backend.

## Declaración de Uso de IA
Se utilizaron herramientas de inteligencia artificial como apoyo durante el desarrollo; los integrantes del equipo revisan, validan y comprenden las decisiones técnicas y el código implementado.
