# Base de datos de EventHub (MongoDB + Mongoose)

## 1. Diagrama entidad-relación

```mermaid
erDiagram
  USER ||--o{ SESSION : "inicia"
  USER ||--o{ AUTHTOKEN : "verifica / recupera"
  USER ||--o{ EVENT : "organiza"
  CATEGORY ||--o{ EVENT : "clasifica"
  USER ||--o{ RESERVATION : "reserva"
  EVENT ||--o{ RESERVATION : "recibe"
  RESERVATION ||--|{ TICKET : "emite (1 por espacio)"
  EVENT ||--o{ TICKET : "admite"
  USER ||--o{ TICKET : "asiste"
  USER ||--o{ REVIEW : "escribe"
  EVENT ||--o{ REVIEW : "recibe"
  EVENT ||--o{ REPORT : "genera"
  USER ||--o{ REPORT : "solicita / es dueño"

  USER {
    ObjectId _id PK
    string name
    string email UK
    string password "bcrypt, select:false"
    string role "attendee | organizer | admin"
    string authProvider "local | google"
    string googleId
    bool isEmailVerified
    bool isActive
    date lastLoginAt
  }
  SESSION {
    ObjectId user FK
    string tokenHash UK "refresh token (SHA-256)"
    date revokedAt
    date expiresAt "TTL"
  }
  AUTHTOKEN {
    ObjectId user FK
    string type "email_verification | password_reset"
    string tokenHash UK
    date usedAt
    date expiresAt "TTL"
  }
  CATEGORY {
    ObjectId _id PK
    string name UK
    string slug UK
    string icon
    string color
    bool isActive
  }
  EVENT {
    ObjectId _id PK
    string title
    string slug UK
    ObjectId category FK
    ObjectId organizer FK
    string location
    string modality
    date date
    int capacity
    int availableSpots "descuento atómico"
    number price
    string currency
    string status "draft | published | cancelled | completed"
    number averageRating
    int ratingsCount
  }
  RESERVATION {
    ObjectId _id PK
    string code UK "RES-XXXXXXXX"
    ObjectId event FK
    ObjectId user FK
    int quantity "1 a 10"
    number unitPrice
    number totalPrice
    string status "confirmed | cancelled"
    date reminderSentAt
    date cancelledAt
    ObjectId cancelledBy FK
  }
  TICKET {
    ObjectId _id PK
    string ticketCode UK "UUID"
    ObjectId reservation FK
    ObjectId event FK
    ObjectId attendee FK
    int seat
    string payload "EH1.codigo.firma HMAC"
    string qrDataUrl
    string status "valid | used | cancelled"
    date usedAt
    ObjectId validatedBy FK
  }
  REVIEW {
    ObjectId _id PK
    ObjectId event FK
    ObjectId user FK
    int rating "1 a 5"
    string comment
    bool isHidden
    ObjectId hiddenBy FK
  }
  REPORT {
    ObjectId _id PK
    ObjectId event FK
    ObjectId organizer FK
    ObjectId generatedBy FK
    string source "manual | cron"
    string format "pdf | csv"
    string key UK "ruta en R2"
    int size
    object metrics
  }
  CRONLOG {
    ObjectId _id PK
    string job "daily-reports | event-reminders"
    string trigger "schedule | manual"
    string status "running | success | partial | failed"
    date startedAt
    date finishedAt
    int durationMs
    object summary
    array errors
  }
```

> `CRONLOG` es independiente: guarda evidencia de las tareas programadas y no referencia otros documentos.

## 2. Índices

| Colección | Índice | Tipo | Para qué sirve |
|---|---|---|---|
| users | `email` | único | Identidad y búsqueda en login |
| users | `{ role, isActive }` | compuesto | Listados de administración |
| sessions | `tokenHash` | único | Localizar el refresh token |
| sessions / authtokens | `expiresAt` | **TTL** | MongoDB elimina solos los registros vencidos |
| categories | `name`, `slug` | únicos | Evitar duplicados y resolver por slug |
| events | `slug` | único | URL amigable |
| events | `{ status, date }`, `{ category, status, date }` | compuestos | Listado público filtrado y ordenado |
| events | `{ organizer, createdAt }` | compuesto | "Mis eventos" |
| reservations | `code` | único | Código visible para el usuario |
| reservations | **`{ event, user }` con `status = confirmed`** | **único parcial** | Un usuario no puede tener dos reservaciones activas del mismo evento, ni siquiera con peticiones simultáneas |
| reservations | `{ user, createdAt }`, `{ event, status, createdAt }` | compuestos | "Mis reservaciones" y listado por evento |
| reservations | `{ event, status, reminderSentAt }` | compuesto | Búsqueda de recordatorios pendientes |
| tickets | `ticketCode` | único | Validación del QR |
| tickets | `{ reservation, seat }` | único | Una entrada por espacio |
| tickets | `{ attendee, createdAt }`, `{ event, status }` | compuestos | "Mis entradas" y control por evento |
| reviews | **`{ event, user }`** | **único** | Una reseña por usuario y evento |
| reviews | `{ event, isHidden, createdAt }` | compuesto | Reseñas visibles de un evento |
| reports | `key` (único), `{ organizer, createdAt }`, `{ event, createdAt }` | mixtos | Historial y descargas |
| cronlogs | `{ job, startedAt }`, `{ startedAt }` | compuestos | Historial de ejecuciones |

## 3. Atomicidad y concurrencia

| Riesgo | Estrategia | Dónde |
|---|---|---|
| **Sobreventa** (varios usuarios compiten por el último cupo) | `findOneAndUpdate({ _id, status: 'published', availableSpots: { $gte: n } }, { $inc: { availableSpots: -n } })`: la condición y el descuento son **una sola operación atómica**; si no cumple devuelve `null` → 409. | `event.repository.reserveSpots` |
| Reservación duplicada del mismo usuario (doble clic, peticiones en paralelo) | Índice único parcial `{ event, user }` para `confirmed`; si falla se **compensa** devolviendo los cupos con `$inc` positivo. | `reservation.service.create` |
| Fallo a mitad del proceso (p. ej. al emitir QR) | Compensación: se eliminan entradas y reservación y se devuelven los espacios. | `reservation.service.create` |
| Doble cancelación | Transición atómica `confirmed → cancelled` (`findOneAndUpdate` con condición de estado); solo la primera libera los cupos. | `reservation.repository.markCancelled` |
| Entrada usada dos veces | Transición atómica `valid → used`; solo una validación simultánea entra. | `ticket.repository.consume` |
| Recordatorio duplicado | `claimReminder`: marca `reminderSentAt` con una operación condicionada antes de enviar el correo. | `cron.repository` |
| Promedio de calificaciones incorrecto con reseñas simultáneas | Se recalcula con agregación (`$avg`, `$sum`) hasta converger; el índice único evita reseñas duplicadas. | `review.service.recalculateEventRating` |
| Dos ejecuciones del mismo cron a la vez | Se busca una ejecución `running` reciente antes de empezar y se cierran las huérfanas. | `cron.service.runCronJob` |

Estas garantías están verificadas por la suite automática (`backend/tests/integration/concurrency.test.js`, `tickets.test.js`, `reviews.test.js`).
