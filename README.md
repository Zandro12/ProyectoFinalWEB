# EventHub

Plataforma Full Stack de gestión de eventos y reservaciones (Proyecto Final – Web II).

## Equipo
- **Alejandro** (Commits 1–10: Arquitectura base, Autenticación/OAuth/Seguridad, RBAC, Categorías, Usuarios, Eventos, Cloudflare R2, SPA Vue 3 + Swagger)
- **Anthony** (Commits 11–20: Reservaciones atómicas, Entradas QR, Reseñas, Dashboards, Cloudflare Worker de reportes, Cron jobs, Testing y Despliegue)

## Stack Tecnológico
| Capa | Tecnología |
|---|---|
| Frontend | Vue 3 (`<script setup>`), Vite, Pinia, Vue Router 4, Axios, Tailwind CSS |
| Backend | Node.js, Express 5, Mongoose, JWT (access + refresh rotativo), bcryptjs, Zod, Swagger UI |
| Base de datos | MongoDB Atlas |
| Correos | Resend |
| Almacenamiento | Cloudflare R2 (compatible con S3) |
| Serverless / API Gateway | Cloudflare Workers |

## Arquitectura del Repositorio
```text
ProyectoFinalWEB/
├─ backend/
│  └─ src/
│     ├─ config/        Variables de entorno, conexión MongoDB y OpenAPI
│     ├─ controllers/   Controladores HTTP desacoplados
│     ├─ middlewares/   authenticate, authorize (RBAC), validate (Zod), rateLimiter, upload, errorHandler
│     ├─ models/        User, Session, AuthToken, Category, Event
│     ├─ repositories/  Acceso a datos encapsulado
│     ├─ routes/        Rutas REST (/auth, /categories, /users, /events, /uploads, /docs)
│     ├─ services/      Lógica de negocio, OAuth 2.0, Resend y Cloudflare R2
│     ├─ utils/         AppError, asyncHandler, tokens, paginación, plantillas HTML y seed
│     └─ validators/    Esquemas Zod de entrada
├─ frontend/
│  └─ src/
│     ├─ components/    Navbar, Footer, EventCard, PaginationBar, ToastContainer, GoogleAuthButton
│     ├─ router/        Rutas SPA y guards de autenticación/roles
│     ├─ services/      Cliente Axios con cola automática de refresh token
│     ├─ stores/        Pinia (auth y notificaciones)
│     └─ views/         Home, Auth, Eventos, Panel Organizador y Panel Admin
├─ serverless/          Cloudflare Worker para reportes asíncronos
└─ docs/                Documentación técnica y diagramas
```

## Ejecución Local

### 1. Variables de entorno
Copia los valores de `.env.example` hacia:
- `backend/.env` (MongoDB Atlas, JWT secrets, Resend, Google OAuth, Cloudflare R2)
- `frontend/.env` (`VITE_API_URL=http://localhost:4000/api` y `VITE_GOOGLE_CLIENT_ID`)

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

### Cuentas Demo (creadas por `npm run seed`)
| Rol | Correo | Contraseña |
|---|---|---|
| Administrador | `admin@eventhub.local` | `AdminEventHub123` |
| Organizador | `organizador@eventhub.local` | `OrgEventHub123` |

## Declaración de Uso de IA
Se utilizaron herramientas de inteligencia artificial como apoyo durante el desarrollo; los integrantes del equipo revisan, validan y comprenden las decisiones técnicas y el código implementado.
