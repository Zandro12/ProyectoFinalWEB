# Guía de evidencias y defensa

Documento de apoyo para la entrega y la defensa oral. Contiene (1) la lista de capturas de pantalla que se deben tomar y (2) un resumen técnico por módulo con lo que conviene saber explicar.

- **Alejandro:** Commits 1–10 (base, autenticación, RBAC, categorías, usuarios, eventos, R2, SPA y Swagger).
- **Anthony:** Commits 11–20 (reservaciones, entradas QR, reseñas, dashboards, correos, Worker, cron jobs, frontend, pruebas y despliegue).

## 1. Checklist de capturas de pantalla

Marca cada una cuando la tengas. Usa el nombre sugerido para el archivo.

### Base del sistema (Alejandro)
- [ ] `01-swagger.png`: `/api/docs` con todas las secciones (Auth, Categories, Events, Reservations, Tickets, Reviews, Dashboard, Reports, Uploads, Users).
- [ ] `02-registro-login.png`: registro y login (con y sin Google).
- [ ] `03-correo-verificacion.png`: correo de verificación recibido (Resend).
- [ ] `04-eventos-publicos.png`: listado con búsqueda, filtros y paginación.
- [ ] `05-evento-r2.png`: evento con imagen subida a Cloudflare R2 y el objeto visible en el panel de R2.
- [ ] `06-rbac.png`: intento de un asistente en una ruta de organizador/admin (respuesta 403) y panel de administración (usuarios, roles, categorías).
- [ ] `07-mongodb-atlas.png`: colecciones y documentos en Atlas.

### Reservaciones y entradas (Anthony)
- [ ] `10-reserva.png`: caja de reservación en el detalle del evento con selector de cantidad.
- [ ] `11-mis-reservaciones.png`: pantalla *Mis reservaciones* (confirmada y cancelada).
- [ ] `12-entradas-qr.png`: modal con las entradas y sus códigos QR.
- [ ] `13-agotado.png`: evento agotado (cupos en 0) y mensaje al intentar reservar.
- [ ] `14-validacion-qr.png`: validador de entradas del organizador: ingreso correcto y "ya utilizada".
- [ ] `15-cancelacion.png`: reservación cancelada y cupos devueltos al evento.
- [ ] `16-correos.png`: correos de confirmación, cancelación y recordatorio.

### Reseñas, dashboards y reportes
- [ ] `20-resenas.png`: reseñas del evento con promedio y estrellas.
- [ ] `21-moderacion.png`: pestaña de moderación del administrador (reseña ocultada).
- [ ] `22-dashboard-organizador.png`: dashboard del organizador (ingresos, ocupación, gráficos).
- [ ] `23-dashboard-admin.png`: estadísticas globales del administrador.
- [ ] `24-reporte-pdf.png`: reporte PDF generado y abierto.
- [ ] `25-reporte-csv.png`: reporte CSV abierto en Excel (tildes correctas).
- [ ] `26-r2-reportes.png`: carpeta `reports/<eventId>/` en Cloudflare R2.
- [ ] `27-worker.png`: panel de Cloudflare Workers con `eventhub-reports` desplegado y sus logs (`npx wrangler tail`).

### Cron jobs y pruebas
- [ ] `30-cron-tab.png`: pestaña *Tareas programadas* con horarios y historial.
- [ ] `31-cron-log-mongo.png`: colección `cronlogs` con ejecuciones `schedule` (evidencia de que corrió solo).
- [ ] `32-cron-consola.png`: consola del backend con `[cron] daily-reports: inicio / fin`.
- [ ] `33-npm-test.png`: salida completa de `npm test` (todas las suites en verde).
- [ ] `34-concurrencia.png`: resultado de `concurrency.test.js` (1 reserva 201, el resto 409, cupo en 0).
- [ ] `35-despliegue.png`: frontend en Vercel, backend en Render y `/api/health` respondiendo `db: connected`.

> Consejo para la demo del cron: en el entorno de pruebas usar `CRON_REPORTS_SCHEDULE=*/2 * * * *` para que corra cada 2 minutos y tomar la captura; luego restaurar `0 23 * * *`.

## 2. Resumen técnico por módulo

### 2.1 Reservaciones (Commit 11)
- **Problema:** evitar la sobreventa cuando varios usuarios reservan a la vez.
- **Solución:** el descuento de cupos es **una operación atómica** de MongoDB (`findOneAndUpdate` con condición `availableSpots >= n` y `$inc`). No se hace "leer, comparar y escribir" porque entre la lectura y la escritura otro usuario podría tomar el cupo.
- **Duplicados:** índice único parcial `{event, user}` para reservaciones `confirmed`; si dos peticiones del mismo usuario llegan juntas, una falla y su descuento se compensa.
- **Cancelación:** transición atómica de estado; solo quien la gana devuelve los cupos. No se cancela si el evento ya inició o hay entradas usadas.
- **Prueba clave:** 20 usuarios contra 1 cupo → exactamente un `201`, el resto `409`, `availableSpots = 0`.

### 2.2 Entradas con QR (Commit 12)
- Una entrada por espacio reservado. El QR contiene `EH1.<ticketCode>.<firma>` firmado con HMAC-SHA256: no se puede inventar ni alterar un código.
- Validación en puerta solo por el organizador del evento o un administrador. El paso `valid → used` es atómico: dos validaciones simultáneas no pueden dejar entrar dos veces.
- Al cancelar la reservación o el evento, las entradas se invalidan.

### 2.3 Reseñas (Commit 13)
- Solo con una reservación confirmada; una reseña por usuario y evento (índice único).
- `averageRating` y `ratingsCount` se recalculan con agregación (`$avg`) al crear, editar, eliminar u ocultar. Se detectó una carrera con reseñas simultáneas y se corrigió recalculando hasta converger.
- El administrador puede moderar (ocultar con motivo); lo oculto no cuenta ni se lista.

### 2.4 Dashboards (Commit 14)
- Agregaciones con `$facet`, `$group`, `$lookup` y `$dateToString` (zona horaria `America/Costa_Rica`).
- El organizador solo ve sus eventos; el administrador ve toda la plataforma. Los listados administrativos van paginados y filtrados con Zod.

### 2.5 Correos (Commit 15)
- Plantillas HTML con escape de datos del usuario (evita inyección de HTML).
- El envío está desacoplado con `notify()`: si Resend falla, la reservación igualmente se completa (se verificó que antes un error síncrono provocaba un 500).

### 2.6 Cloudflare Worker de reportes (Commit 16)
- Funciona como API Gateway + función serverless: recibe JSON, valida un token compartido, genera el PDF/CSV y lo guarda en R2.
- El backend nunca confía ciegamente en la respuesta: valida que la llave sea `reports/<eventId>/...` y usa tiempo límite. El usuario descarga con una URL firmada de 15 minutos.
- Errores controlados: Worker caído → 502, lento → 504, sin configurar → 503.

### 2.7 Cron jobs (Commit 17)
- `node-cron` con horarios configurables por variables de entorno y zona horaria propia.
- Evidencia en `cronlogs`; sin solapamientos; cierre de ejecuciones huérfanas; un fallo nunca tumba el servidor. No arranca con `NODE_ENV=test`.
- Los recordatorios se reservan atómicamente (`reminderSentAt`) para no enviar dos veces.

### 2.8 Frontend (Commit 18)
- Vue 3 `<script setup>`, Pinia, Tailwind v4. Componentes reutilizables (`StarRating`, `ConfirmModal`, `StatCard`, `MiniBarChart`).
- Pantallas nuevas: Mis reservaciones, Dashboard del organizador (validador de QR y reportes) y pestañas de administración (estadísticas, eventos, moderación, cron).

### 2.9 Pruebas (Commit 19)
- Jest + Supertest sobre MongoDB en memoria: unitarias, integración, RBAC, Zod, concurrencia y el Worker real con un R2 simulado. Se ejecutan con `npm test` dentro de `backend/`.

### 2.10 Documentación y despliegue (Commit 20)
- OpenAPI completo en `/api/docs`, diagramas en `docs/`, configuración de despliegue (`render.yaml`, `vercel.json`, `wrangler.toml`).

## 3. Preguntas probables en la defensa

| Pregunta | Respuesta corta |
|---|---|
| ¿Cómo evitan la sobreventa? | Descuento atómico condicionado con `$inc` en una sola operación de MongoDB + índice único parcial + compensaciones. |
| ¿Por qué no usar transacciones? | La operación atómica de un solo documento ya garantiza el invariante; evita requerir réplica y es más rápida. Las compensaciones cubren los pasos posteriores. |
| ¿Qué pasa si falla el correo? | Nada: se registra el error y la operación principal continúa. |
| ¿Cómo evitan que un QR se falsifique o se use dos veces? | Firma HMAC-SHA256 verificada en tiempo constante y consumo atómico `valid → used`. |
| ¿Cómo se protege el Worker? | Token Bearer compartido (secreto de Wrangler), comparación en tiempo constante, validación de payload y límite de tamaño. |
| ¿Cómo garantizan que el cron no duplica trabajo? | Bloqueo por ejecución en `cronlogs` y reserva atómica de cada recordatorio. |
| ¿Cómo se maneja la sesión? | Access token de 15 min + refresh token rotativo en cookie `httpOnly`; si se reutiliza un refresh viejo se rechaza. |
| ¿Cómo comprueban que todo funciona? | Suite automatizada (`npm test`) y evidencia en `cronlogs`. |

## 4. Reparto sugerido para exponer

| Quién | Tema |
|---|---|
| Alejandro | Arquitectura por capas, autenticación y OAuth, RBAC, categorías/usuarios/eventos, R2 y la SPA base |
| Anthony | Reservaciones atómicas y concurrencia, QR, reseñas, dashboards, correos, Worker, cron jobs, pruebas y despliegue |
| Ambos | Demo en vivo: registro → reserva → QR → validación → reseña → reporte → ejecución del cron |
