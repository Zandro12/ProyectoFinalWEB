# Arquitectura de EventHub

EventHub es una plataforma Full Stack de eventos y reservaciones. Este documento describe sus componentes, cómo se comunican y qué servicios externos utiliza.

## 1. Diagrama de componentes

```mermaid
flowchart LR
  subgraph Cliente
    SPA["SPA Vue 3 + Vite<br/>Pinia · Router · Axios · Tailwind"]
  end

  subgraph API["Backend Node.js + Express 5 (Render)"]
    direction TB
    MW["Middlewares<br/>helmet · cors · rateLimiter<br/>authenticate · authorize (RBAC) · validate (Zod)"]
    RT["Routes → Controllers"]
    SV["Services<br/>auth · event · reservation · ticket<br/>review · dashboard · report · mail · cron"]
    RP["Repositories"]
    MD["Models (Mongoose)"]
    CR["Scheduler (node-cron)<br/>reportes diarios · recordatorios"]
    MW --> RT --> SV --> RP --> MD
    CR --> SV
  end

  subgraph Externos["Servicios externos"]
    DB[("MongoDB Atlas")]
    GO["Google OAuth 2.0"]
    RS["Resend<br/>(correos)"]
    W["Cloudflare Worker<br/>(API Gateway + función serverless)"]
    R2[("Cloudflare R2<br/>imágenes y reportes")]
  end

  SPA -- "HTTPS · JSON · Bearer JWT<br/>cookie httpOnly (refresh)" --> MW
  MD --> DB
  SV -- "ID Token / redirección" --> GO
  SV -- "API REST" --> RS
  SV -- "POST /reports (Bearer token)" --> W
  W -- "binding REPORTS_BUCKET" --> R2
  SV -- "SDK S3 · URLs firmadas" --> R2
  SPA -. "descarga con URL firmada (15 min)" .-> R2
```

## 2. Capas del backend

| Capa | Responsabilidad | Carpeta |
|---|---|---|
| Rutas | Declaran endpoints y encadenan middlewares | `backend/src/routes` |
| Middlewares | Autenticación JWT, RBAC, validación Zod, límites de peticiones, errores | `backend/src/middlewares` |
| Controladores | Traducen HTTP ↔ servicios (sin lógica de negocio) | `backend/src/controllers` |
| Servicios | Reglas de negocio, compensaciones, correos, integración con el Worker | `backend/src/services` |
| Repositorios | Consultas y operaciones atómicas sobre MongoDB | `backend/src/repositories` |
| Modelos | Esquemas Mongoose e índices | `backend/src/models` |
| Validadores | Esquemas Zod de body, params y query | `backend/src/validators` |

Una petición típica (`POST /api/reservations`):

```mermaid
sequenceDiagram
  participant C as Cliente
  participant M as Middlewares
  participant S as reservationService
  participant R as Repositorios
  participant DB as MongoDB
  participant T as ticketService
  participant Mail as Resend

  C->>M: POST /api/reservations (Bearer)
  M->>M: authenticate · authorize(attendee) · validate(Zod)
  M->>S: create({ eventId, quantity })
  S->>R: reserveSpots (findOneAndUpdate + $inc condicionado)
  R->>DB: operación atómica
  DB-->>R: evento actualizado o null (sin cupo → 409)
  S->>R: crear reservación (índice único parcial)
  S->>T: emitir una entrada con QR firmado por espacio
  S-->>Mail: correo de confirmación (sin esperar, sin afectar la operación)
  S-->>C: 201 { reservation, tickets }
```

## 3. Integraciones externas

| Servicio | Uso | Configuración |
|---|---|---|
| **MongoDB Atlas** | Base de datos principal | `MONGODB_URI` |
| **Google OAuth 2.0** | Inicio de sesión con Google (redirección e ID Token) | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_CALLBACK_URL` |
| **Resend** | Verificación de correo, recuperación de contraseña, confirmación y cancelación de reservas, recordatorios y aviso de reportes | `RESEND_API_KEY`, `MAIL_FROM` |
| **Cloudflare R2** | Imágenes de eventos y reportes generados; descarga mediante URLs firmadas temporales | `R2_*` |
| **Cloudflare Workers** | Función serverless que genera el PDF/CSV y lo guarda en R2; actúa como API Gateway protegido con token | `REPORTS_WORKER_URL`, `REPORTS_WORKER_TOKEN` |
| **Cron Jobs (node-cron)** | Reporte diario de eventos activos y recordatorios previos al evento | `CRON_*` |

### Cloudflare Worker de reportes

1. El backend consulta MongoDB (evento, reservaciones y métricas) y envía un JSON a `POST {REPORTS_WORKER_URL}/reports` con `Authorization: Bearer <token>` y un límite de tiempo (`AbortSignal.timeout`).
2. El Worker valida el token (comparación en tiempo constante) y el contenido, genera un PDF 1.4 válido o un CSV (con BOM y protección contra *CSV injection*) y lo guarda en R2 bajo `reports/<eventId>/`.
3. Responde `{ key, format, size, generatedAt }`. El backend verifica que la llave pertenezca al evento, registra el metadato en la colección `reports` y entrega una URL firmada de 15 minutos.

### Tareas programadas

| Tarea | Horario por defecto | Qué hace |
|---|---|---|
| `daily-reports` | `0 23 * * *` (11:00 PM, America/Costa_Rica) | Genera un reporte por cada evento activo y avisa al organizador por correo |
| `event-reminders` | `0 * * * *` (cada hora) | Envía recordatorio a quienes tienen reservación confirmada en eventos que inician en las próximas 24 h (sin duplicados) |

Cada ejecución queda registrada en la colección `cronlogs` (inicio, fin, duración, resumen y errores), se evita que dos ejecuciones de la misma tarea se solapen y un administrador puede lanzarlas manualmente desde el panel para las demostraciones.

## 4. Seguridad

- Contraseñas con bcrypt; access token JWT de corta duración y refresh token **rotativo** en cookie `httpOnly`, con detección de reutilización.
- RBAC (`attendee`, `organizer`, `admin`) y verificación de propiedad del recurso en los servicios.
- Validación estricta de entrada con Zod en cada endpoint; errores 400 con detalle por campo.
- `helmet`, CORS restringido a `CLIENT_URL`, límites de peticiones (general y estricto para autenticación).
- Códigos QR firmados con HMAC-SHA256 (`TICKET_SECRET`); una entrada solo puede consumirse una vez.
- Secretos únicamente por variables de entorno; el Worker rechaza todo si no tiene token configurado.

## 5. Despliegue

| Pieza | Plataforma | Archivo de configuración |
|---|---|---|
| Frontend (SPA) | Vercel (o cualquier hosting estático) | `frontend/vercel.json`, `frontend/public/_redirects` |
| Backend | Render | `render.yaml` |
| Worker de reportes | Cloudflare Workers | `serverless/wrangler.toml` |
| Base de datos | MongoDB Atlas | — |

Los pasos detallados están en el [README](../README.md#despliegue).
