/**
 * Especificación OpenAPI 3.0 de la API, usada para generar la UI de Swagger
 * (/api-docs). Cada entrada de "paths" documenta método, parámetros,
 * cuerpo esperado y posibles respuestas de un endpoint real definido en routes/.
 */
export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'EventHub API',
    version: '1.0.0',
    description:
      'API REST de EventHub: autenticación segura (JWT + rotación de refresh tokens + Google OAuth 2.0), control de roles (RBAC), gestión de categorías, usuarios, eventos y almacenamiento en Cloudflare R2.',
  },
  servers: [{ url: '/api', description: 'Servidor API' }],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
  },
  tags: [
    { name: 'Health', description: 'Estado del servicio y conexión a MongoDB' },
    { name: 'Auth', description: 'Registro, login, refresh tokens, Google OAuth, verificación y reset' },
    { name: 'Categories', description: 'Consulta pública y administración de categorías' },
    { name: 'Events', description: 'Exploración pública y gestión de eventos por organizadores' },
    { name: 'Uploads', description: 'Almacenamiento de imágenes en Cloudflare R2' },
    { name: 'Reports', description: 'Reportes PDF/CSV generados por un Cloudflare Worker y guardados en R2' },
    { name: 'Dashboard', description: 'Estadísticas con agregaciones de MongoDB para organizadores y administradores' },
    { name: 'Reviews', description: 'Comentarios y calificaciones de eventos con moderación' },
    { name: 'Tickets', description: 'Entradas digitales con código QR firmado y validación de acceso (check-in)' },
    { name: 'Reservations', description: 'Reservaciones atómicas con control de concurrencia y cancelación' },
    { name: 'Users (Admin)', description: 'Administración de usuarios y roles' },
  ],
  paths: {
    '/health': {
      get: {
        tags: ['Health'],
        summary: 'Verifica estado del servidor y conexión a MongoDB',
        responses: { 200: { description: 'Servicio operativo' } },
      },
    },
    '/auth/register': {
      post: {
        tags: ['Auth'],
        summary: 'Registra un usuario (attendee u organizer) y envía correo de verificación',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['name', 'email', 'password'],
                properties: {
                  name: { type: 'string', example: 'Alejandro Mora' },
                  email: { type: 'string', format: 'email', example: 'alejandro@correo.com' },
                  password: { type: 'string', example: 'ClaveSegura123' },
                  role: { type: 'string', enum: ['attendee', 'organizer'] },
                },
              },
            },
          },
        },
        responses: {
          201: { description: 'Usuario creado + cookie httpOnly refreshToken' },
          409: { description: 'Email ya registrado' },
        },
      },
    },
    '/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Inicia sesión con email y contraseña',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'password'],
                properties: {
                  email: { type: 'string', format: 'email' },
                  password: { type: 'string' },
                },
              },
            },
          },
        },
        responses: { 200: { description: 'Sesión iniciada' }, 401: { description: 'Credenciales inválidas' } },
      },
    },
    '/auth/refresh': {
      post: {
        tags: ['Auth'],
        summary: 'Rota el refresh token (cookie httpOnly) y emite un nuevo access token',
        responses: { 200: { description: 'Tokens renovados' }, 401: { description: 'Sesión inválida o revocada' } },
      },
    },
    '/auth/logout': {
      post: {
        tags: ['Auth'],
        summary: 'Revoca la sesión actual y limpia la cookie de refresh token',
        responses: { 200: { description: 'Sesión cerrada' } },
      },
    },
    '/auth/logout-all': {
      post: {
        tags: ['Auth'],
        security: [{ bearerAuth: [] }],
        summary: 'Cierra todas las sesiones activas del usuario',
        responses: { 200: { description: 'Sesiones revocadas' } },
      },
    },
    '/auth/me': {
      get: {
        tags: ['Auth'],
        security: [{ bearerAuth: [] }],
        summary: 'Obtiene el perfil del usuario autenticado',
        responses: { 200: { description: 'Perfil actual' } },
      },
      patch: {
        tags: ['Auth'],
        security: [{ bearerAuth: [] }],
        summary: 'Actualiza nombre o avatar del usuario autenticado',
        responses: { 200: { description: 'Perfil actualizado' } },
      },
    },
    '/auth/change-password': {
      post: {
        tags: ['Auth'],
        security: [{ bearerAuth: [] }],
        summary: 'Cambia la contraseña actual y revoca sesiones previas',
        responses: { 200: { description: 'Contraseña actualizada' } },
      },
    },
    '/auth/google': {
      get: {
        tags: ['Auth'],
        summary: 'Inicia redirección OAuth 2.0 hacia Google con cookie anti-CSRF state',
        responses: { 302: { description: 'Redirección a Google' } },
      },
      post: {
        tags: ['Auth'],
        summary: 'Autentica mediante ID Token de Google',
        responses: { 200: { description: 'Autenticado con Google' } },
      },
    },
    '/auth/verify-email': {
      post: {
        tags: ['Auth'],
        summary: 'Verifica el correo electrónico mediante token de un solo uso',
        responses: { 200: { description: 'Correo verificado' }, 400: { description: 'Token inválido o vencido' } },
      },
    },
    '/auth/resend-verification': {
      post: {
        tags: ['Auth'],
        security: [{ bearerAuth: [] }],
        summary: 'Reenvía el correo de verificación de cuenta',
        responses: { 200: { description: 'Correo enviado' } },
      },
    },
    '/auth/forgot-password': {
      post: {
        tags: ['Auth'],
        summary: 'Envía correo con enlace temporal de recuperación de contraseña (Resend)',
        responses: { 200: { description: 'Solicitud procesada' } },
      },
    },
    '/auth/reset-password': {
      post: {
        tags: ['Auth'],
        summary: 'Restablece la contraseña validando e invalidando el token de un solo uso',
        responses: { 200: { description: 'Contraseña restablecida' }, 400: { description: 'Token inválido' } },
      },
    },
    '/categories': {
      get: {
        tags: ['Categories'],
        summary: 'Lista categorías activas (admin puede incluir inactivas)',
        responses: { 200: { description: 'Listado paginado de categorías' } },
      },
      post: {
        tags: ['Categories'],
        security: [{ bearerAuth: [] }],
        summary: 'Crea una nueva categoría (solo admin)',
        responses: { 201: { description: 'Categoría creada' }, 403: { description: 'Sin permisos' } },
      },
    },
    '/categories/{id}': {
      get: {
        tags: ['Categories'],
        summary: 'Obtiene categoría por ID o slug',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Categoría encontrada' } },
      },
      patch: {
        tags: ['Categories'],
        security: [{ bearerAuth: [] }],
        summary: 'Actualiza una categoría (solo admin)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Categoría actualizada' } },
      },
      delete: {
        tags: ['Categories'],
        security: [{ bearerAuth: [] }],
        summary: 'Elimina una categoría sin eventos asociados (solo admin)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Categoría eliminada' }, 409: { description: 'Tiene eventos asociados' } },
      },
    },
    '/events': {
      get: {
        tags: ['Events'],
        summary: 'Busca y filtra eventos publicados con paginación',
        parameters: [
          { name: 'search', in: 'query', schema: { type: 'string' } },
          { name: 'category', in: 'query', schema: { type: 'string' } },
          { name: 'location', in: 'query', schema: { type: 'string' } },
          { name: 'dateFrom', in: 'query', schema: { type: 'string', format: 'date-time' } },
          { name: 'dateTo', in: 'query', schema: { type: 'string', format: 'date-time' } },
          { name: 'isFree', in: 'query', schema: { type: 'boolean' } },
          { name: 'onlyAvailable', in: 'query', schema: { type: 'boolean' } },
          { name: 'page', in: 'query', schema: { type: 'integer' } },
          { name: 'limit', in: 'query', schema: { type: 'integer' } },
        ],
        responses: { 200: { description: 'Listado paginado de eventos' } },
      },
      post: {
        tags: ['Events'],
        security: [{ bearerAuth: [] }],
        summary: 'Crea un evento (organizer o admin)',
        responses: { 201: { description: 'Evento creado' } },
      },
    },
    '/events/mine': {
      get: {
        tags: ['Events'],
        security: [{ bearerAuth: [] }],
        summary: 'Lista todos los eventos creados por el organizador autenticado',
        responses: { 200: { description: 'Eventos del organizador' } },
      },
    },
    '/events/{id}': {
      get: {
        tags: ['Events'],
        summary: 'Obtiene el detalle de un evento por ID o slug',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Detalle del evento' }, 404: { description: 'No encontrado' } },
      },
      patch: {
        tags: ['Events'],
        security: [{ bearerAuth: [] }],
        summary: 'Actualiza un evento propio (o cualquiera si es admin)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Evento actualizado' }, 403: { description: 'No propietario' } },
      },
      delete: {
        tags: ['Events'],
        security: [{ bearerAuth: [] }],
        summary: 'Elimina un evento sin reservaciones y limpia su imagen en R2',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Evento eliminado' } },
      },
    },
    '/events/{id}/publish': {
      patch: {
        tags: ['Events'],
        security: [{ bearerAuth: [] }],
        summary: 'Publica un evento en borrador',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Evento publicado' } },
      },
    },
    '/events/{id}/cancel': {
      patch: {
        tags: ['Events'],
        security: [{ bearerAuth: [] }],
        summary: 'Cancela un evento activo',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Evento cancelado' } },
      },
    },
    '/reservations': {
      post: {
        tags: ['Reservations'],
        security: [{ bearerAuth: [] }],
        summary: 'Reserva espacios en un evento (attendee). Descuento atómico sin sobreventa y emisión de entradas con QR',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['eventId'],
                properties: {
                  eventId: { type: 'string', example: '665f1c2e8a1b2c3d4e5f6a7b' },
                  quantity: { type: 'integer', minimum: 1, maximum: 10, default: 1 },
                },
              },
            },
          },
        },
        responses: {
          201: { description: 'Reservación creada' },
          400: { description: 'Evento no publicado, ya inició o datos inválidos' },
          403: { description: 'Solo los asistentes pueden reservar' },
          404: { description: 'Evento no encontrado' },
          409: { description: 'Sin cupo suficiente o reservación activa duplicada' },
        },
      },
    },
    '/reservations/mine': {
      get: {
        tags: ['Reservations'],
        security: [{ bearerAuth: [] }],
        summary: 'Historial de reservaciones del usuario autenticado',
        parameters: [
          { name: 'status', in: 'query', schema: { type: 'string', enum: ['confirmed', 'cancelled'] } },
          { name: 'page', in: 'query', schema: { type: 'integer' } },
          { name: 'limit', in: 'query', schema: { type: 'integer' } },
        ],
        responses: { 200: { description: 'Listado paginado de reservaciones propias' } },
      },
    },
    '/reservations/event/{eventId}': {
      get: {
        tags: ['Reservations'],
        security: [{ bearerAuth: [] }],
        summary: 'Reservaciones de un evento (organizador dueño o admin)',
        parameters: [
          { name: 'eventId', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'status', in: 'query', schema: { type: 'string', enum: ['confirmed', 'cancelled'] } },
          { name: 'page', in: 'query', schema: { type: 'integer' } },
          { name: 'limit', in: 'query', schema: { type: 'integer' } },
        ],
        responses: { 200: { description: 'Listado paginado' }, 403: { description: 'No es el organizador del evento' } },
      },
    },
    '/reservations/{id}': {
      get: {
        tags: ['Reservations'],
        security: [{ bearerAuth: [] }],
        summary: 'Detalle de una reservación (dueño, organizador del evento o admin)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Detalle de la reservación' }, 404: { description: 'No encontrada' } },
      },
    },
    '/reservations/{id}/cancel': {
      patch: {
        tags: ['Reservations'],
        security: [{ bearerAuth: [] }],
        summary: 'Cancela una reservación antes de que inicie el evento y devuelve los espacios',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          200: { description: 'Reservación cancelada' },
          400: { description: 'El evento ya inició' },
          403: { description: 'No es el dueño de la reservación' },
          409: { description: 'Ya estaba cancelada' },
        },
      },
    },
    '/tickets/mine': {
      get: {
        tags: ['Tickets'],
        security: [{ bearerAuth: [] }],
        summary: 'Entradas digitales (con QR) del usuario autenticado',
        parameters: [
          { name: 'status', in: 'query', schema: { type: 'string', enum: ['valid', 'used', 'cancelled'] } },
          { name: 'reservation', in: 'query', schema: { type: 'string' } },
          { name: 'page', in: 'query', schema: { type: 'integer' } },
          { name: 'limit', in: 'query', schema: { type: 'integer' } },
        ],
        responses: { 200: { description: 'Listado paginado de entradas' } },
      },
    },
    '/tickets/validate': {
      post: {
        tags: ['Tickets'],
        security: [{ bearerAuth: [] }],
        summary: 'Valida y consume una entrada en puerta (organizador dueño del evento o admin)',
        description:
          'Verifica la firma del QR y cambia la entrada de valid a used con una operación atómica: un mismo QR no puede usarse dos veces.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['code'],
                properties: {
                  code: { type: 'string', description: 'Contenido del QR (EH1.<código>.<firma>) o el código UUID de la entrada' },
                  eventId: { type: 'string', description: 'Opcional: exige que la entrada pertenezca a este evento' },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Entrada válida, ingreso registrado' },
          400: { description: 'QR inválido/alterado o entrada de otro evento' },
          403: { description: 'No es el organizador del evento' },
          404: { description: 'La entrada no existe' },
          409: { description: 'Entrada ya utilizada o cancelada' },
        },
      },
    },
    '/tickets/{idOrCode}': {
      get: {
        tags: ['Tickets'],
        security: [{ bearerAuth: [] }],
        summary: 'Detalle de una entrada por ID o código (dueño, organizador del evento o admin)',
        parameters: [{ name: 'idOrCode', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Detalle de la entrada' }, 404: { description: 'No encontrada' } },
      },
    },
    '/reviews': {
      post: {
        tags: ['Reviews'],
        security: [{ bearerAuth: [] }],
        summary: 'Publica una calificación (1 a 5) y comentario; exige reservación confirmada en el evento',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['eventId', 'rating'],
                properties: {
                  eventId: { type: 'string' },
                  rating: { type: 'integer', minimum: 1, maximum: 5 },
                  comment: { type: 'string', maxLength: 1000 },
                },
              },
            },
          },
        },
        responses: {
          201: { description: 'Reseña publicada; se recalcula averageRating y ratingsCount del evento' },
          400: { description: 'Datos inválidos' },
          403: { description: 'No tiene una reservación confirmada en el evento' },
          404: { description: 'Evento no encontrado' },
          409: { description: 'Ya existe una reseña del usuario para el evento' },
        },
      },
    },
    '/reviews/mine': {
      get: {
        tags: ['Reviews'],
        security: [{ bearerAuth: [] }],
        summary: 'Reseñas publicadas por el usuario autenticado',
        parameters: [
          { name: 'page', in: 'query', schema: { type: 'integer' } },
          { name: 'limit', in: 'query', schema: { type: 'integer' } },
        ],
        responses: { 200: { description: 'Listado paginado' } },
      },
    },
    '/reviews/event/{eventId}': {
      get: {
        tags: ['Reviews'],
        summary: 'Reseñas públicas (visibles) de un evento con resumen del promedio y distribución',
        parameters: [
          { name: 'eventId', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'rating', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 5 } },
          { name: 'sort', in: 'query', schema: { type: 'string', enum: ['recent', 'highest', 'lowest'] } },
          { name: 'page', in: 'query', schema: { type: 'integer' } },
          { name: 'limit', in: 'query', schema: { type: 'integer' } },
        ],
        responses: { 200: { description: 'items, pagination, summary, myReview y canReview' }, 404: { description: 'Evento no encontrado' } },
      },
    },
    '/reviews/moderation': {
      get: {
        tags: ['Reviews'],
        security: [{ bearerAuth: [] }],
        summary: 'Lista reseñas para moderación (admin): visibles y ocultas',
        parameters: [
          { name: 'status', in: 'query', schema: { type: 'string', enum: ['all', 'visible', 'hidden'] } },
          { name: 'event', in: 'query', schema: { type: 'string' } },
          { name: 'rating', in: 'query', schema: { type: 'integer' } },
          { name: 'search', in: 'query', schema: { type: 'string' } },
          { name: 'page', in: 'query', schema: { type: 'integer' } },
          { name: 'limit', in: 'query', schema: { type: 'integer' } },
        ],
        responses: { 200: { description: 'Listado paginado' }, 403: { description: 'Solo administradores' } },
      },
    },
    '/reviews/{id}': {
      patch: {
        tags: ['Reviews'],
        security: [{ bearerAuth: [] }],
        summary: 'Edita la reseña propia (calificación y/o comentario)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Reseña actualizada' }, 403: { description: 'No es el autor' } },
      },
      delete: {
        tags: ['Reviews'],
        security: [{ bearerAuth: [] }],
        summary: 'Elimina una reseña (autor o administrador)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Reseña eliminada' }, 403: { description: 'No tiene permisos' } },
      },
    },
    '/reviews/{id}/moderation': {
      patch: {
        tags: ['Reviews'],
        security: [{ bearerAuth: [] }],
        summary: 'Oculta o vuelve a mostrar una reseña (admin); recalcula el promedio del evento',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['isHidden'],
                properties: { isHidden: { type: 'boolean' }, reason: { type: 'string', maxLength: 300 } },
              },
            },
          },
        },
        responses: { 200: { description: 'Reseña moderada' }, 403: { description: 'Solo administradores' } },
      },
    },
    '/dashboard/organizer': {
      get: {
        tags: ['Dashboard'],
        security: [{ bearerAuth: [] }],
        summary: 'Dashboard del organizador: eventos, reservaciones, ocupación, ingresos estimados y serie reciente',
        description:
          'Un organizador ve solo sus eventos. Un administrador ve toda la plataforma o, con organizerId, los de un organizador. La ocupación considera eventos publicados y finalizados.',
        parameters: [
          { name: 'days', in: 'query', schema: { type: 'integer', minimum: 7, maximum: 90, default: 30 }, description: 'Días de la serie de reservaciones recientes' },
          { name: 'eventsLimit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 50, default: 10 }, description: 'Cantidad de eventos en la ocupación por evento' },
          { name: 'organizerId', in: 'query', schema: { type: 'string' }, description: 'Solo administradores' },
        ],
        responses: { 200: { description: 'Estadísticas del organizador' }, 403: { description: 'Sin permisos' } },
      },
    },
    '/dashboard/admin': {
      get: {
        tags: ['Dashboard'],
        security: [{ bearerAuth: [] }],
        summary: 'Estadísticas generales de la plataforma (admin)',
        parameters: [{ name: 'days', in: 'query', schema: { type: 'integer', minimum: 7, maximum: 90, default: 30 } }],
        responses: { 200: { description: 'Usuarios por rol, eventos por estado y categoría, reservaciones, ocupación, reseñas' }, 403: { description: 'Solo administradores' } },
      },
    },
    '/dashboard/admin/events': {
      get: {
        tags: ['Dashboard'],
        security: [{ bearerAuth: [] }],
        summary: 'Listado administrativo de todos los eventos con filtros y paginación',
        parameters: [
          { name: 'status', in: 'query', schema: { type: 'string', enum: ['draft', 'published', 'cancelled', 'completed'] } },
          { name: 'category', in: 'query', schema: { type: 'string' } },
          { name: 'organizer', in: 'query', schema: { type: 'string' } },
          { name: 'search', in: 'query', schema: { type: 'string' } },
          { name: 'from', in: 'query', schema: { type: 'string', example: '2026-12-01' } },
          { name: 'to', in: 'query', schema: { type: 'string', example: '2026-12-31' } },
          { name: 'page', in: 'query', schema: { type: 'integer' } },
          { name: 'limit', in: 'query', schema: { type: 'integer' } },
        ],
        responses: { 200: { description: 'Listado paginado con ocupación y reservaciones por evento' }, 403: { description: 'Solo administradores' } },
      },
    },
    '/dashboard/admin/reservations': {
      get: {
        tags: ['Dashboard'],
        security: [{ bearerAuth: [] }],
        summary: 'Listado administrativo de todas las reservaciones con filtros y paginación',
        parameters: [
          { name: 'status', in: 'query', schema: { type: 'string', enum: ['confirmed', 'cancelled'] } },
          { name: 'event', in: 'query', schema: { type: 'string' } },
          { name: 'user', in: 'query', schema: { type: 'string' } },
          { name: 'search', in: 'query', schema: { type: 'string' }, description: 'Código de reservación (prefijo)' },
          { name: 'from', in: 'query', schema: { type: 'string' } },
          { name: 'to', in: 'query', schema: { type: 'string' } },
          { name: 'page', in: 'query', schema: { type: 'integer' } },
          { name: 'limit', in: 'query', schema: { type: 'integer' } },
        ],
        responses: { 200: { description: 'Listado paginado' }, 403: { description: 'Solo administradores' } },
      },
    },
    '/reports/events/{eventId}': {
      post: {
        tags: ['Reports'],
        security: [{ bearerAuth: [] }],
        summary: 'Genera un reporte PDF o CSV del evento (organizador dueño o admin)',
        description:
          'El backend consulta MongoDB, invoca por HTTP al Cloudflare Worker (REPORTS_WORKER_URL), que genera el archivo y lo guarda en R2. Devuelve el metadato y una URL firmada temporal.',
        parameters: [{ name: 'eventId', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: {
          content: {
            'application/json': {
              schema: { type: 'object', properties: { format: { type: 'string', enum: ['pdf', 'csv'], default: 'pdf' } } },
            },
          },
        },
        responses: {
          201: { description: 'Reporte generado: report, downloadUrl y expiresIn' },
          400: { description: 'Formato inválido' },
          403: { description: 'No es el organizador del evento' },
          404: { description: 'Evento no encontrado' },
          502: { description: 'El Worker respondió con error o con datos inválidos' },
          503: { description: 'Servicio de reportes no configurado' },
          504: { description: 'El Worker no respondió a tiempo' },
        },
      },
    },
    '/reports/mine': {
      get: {
        tags: ['Reports'],
        security: [{ bearerAuth: [] }],
        summary: 'Reportes del organizador (manuales y automáticos); el admin ve todos',
        parameters: [
          { name: 'event', in: 'query', schema: { type: 'string' } },
          { name: 'format', in: 'query', schema: { type: 'string', enum: ['pdf', 'csv'] } },
          { name: 'page', in: 'query', schema: { type: 'integer' } },
          { name: 'limit', in: 'query', schema: { type: 'integer' } },
        ],
        responses: { 200: { description: 'Listado paginado de reportes' } },
      },
    },
    '/reports/{id}/download': {
      get: {
        tags: ['Reports'],
        security: [{ bearerAuth: [] }],
        summary: 'URL firmada temporal (15 min) para descargar un reporte desde R2',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'downloadUrl y expiresIn' }, 403: { description: 'Sin permisos' }, 404: { description: 'No encontrado' } },
      },
    },
    '/dashboard/cron-logs': {
      get: {
        tags: ['Dashboard'],
        security: [{ bearerAuth: [] }],
        summary: 'Historial de ejecuciones de los cron jobs y su programación vigente (admin)',
        parameters: [
          { name: 'job', in: 'query', schema: { type: 'string', enum: ['daily-reports', 'event-reminders'] } },
          { name: 'status', in: 'query', schema: { type: 'string', enum: ['running', 'success', 'partial', 'failed'] } },
          { name: 'trigger', in: 'query', schema: { type: 'string', enum: ['schedule', 'manual'] }, description: 'schedule = ejecutada automáticamente por el reloj' },
          { name: 'page', in: 'query', schema: { type: 'integer' } },
          { name: 'limit', in: 'query', schema: { type: 'integer' } },
        ],
        responses: { 200: { description: 'items, pagination y schedules' }, 403: { description: 'Solo administradores' } },
      },
    },
    '/dashboard/cron-jobs/{job}/run': {
      post: {
        tags: ['Dashboard'],
        security: [{ bearerAuth: [] }],
        summary: 'Ejecuta una tarea programada manualmente para una demostración (admin)',
        parameters: [{ name: 'job', in: 'path', required: true, schema: { type: 'string', enum: ['daily-reports', 'event-reminders'] } }],
        responses: { 200: { description: 'Ejecución registrada en CronLog con trigger manual' }, 400: { description: 'Tarea desconocida' } },
      },
    },
    '/uploads/image': {
      post: {
        tags: ['Uploads'],
        security: [{ bearerAuth: [] }],
        summary: 'Valida firma binaria y sube una imagen de evento a Cloudflare R2',
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                properties: { image: { type: 'string', format: 'binary' } },
              },
            },
          },
        },
        responses: { 201: { description: 'Imagen almacenada en R2' } },
      },
    },
    '/uploads/presign': {
      post: {
        tags: ['Uploads'],
        security: [{ bearerAuth: [] }],
        summary: 'Genera URL pre-firmada de subida directa a Cloudflare R2',
        responses: { 200: { description: 'URL pre-firmada generada' } },
      },
    },
    '/users': {
      get: {
        tags: ['Users (Admin)'],
        security: [{ bearerAuth: [] }],
        summary: 'Lista usuarios con filtros por rol, estado, búsqueda y paginación (solo admin)',
        responses: { 200: { description: 'Usuarios paginados' } },
      },
    },
    '/users/{id}/role': {
      patch: {
        tags: ['Users (Admin)'],
        security: [{ bearerAuth: [] }],
        summary: 'Actualiza el rol de un usuario (solo admin)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Rol actualizado' } },
      },
    },
    '/users/{id}/status': {
      patch: {
        tags: ['Users (Admin)'],
        security: [{ bearerAuth: [] }],
        summary: 'Activa o desactiva un usuario revocando sesiones si se desactiva (solo admin)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Estado actualizado' } },
      },
    },
  },
};
