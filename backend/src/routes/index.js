import { Router } from 'express';
import mongoose from 'mongoose';
import swaggerUi from 'swagger-ui-express';
import { openApiSpec } from '../config/openapi.js';
import authRoutes from './auth.routes.js';
import categoryRoutes from './category.routes.js';
import userRoutes from './user.routes.js';
import eventRoutes from './event.routes.js';
import uploadRoutes from './upload.routes.js';
import reservationRoutes from './reservation.routes.js';
import ticketRoutes from './ticket.routes.js';
import reviewRoutes from './review.routes.js';
import dashboardRoutes from './dashboard.routes.js';
import reportRoutes from './report.routes.js';

// Router raíz del API: se monta en app.js bajo el prefijo /api y agrupa todos los
// sub-routers por recurso, además de /health y la documentación Swagger (/api/docs).
const router = Router();

// Estado del servicio y de la base de datos.
router.get('/health', (req, res) => {
  const dbStates = ['disconnected', 'connected', 'connecting', 'disconnecting'];
  res.json({
    success: true,
    status: 'ok',
    uptime: process.uptime(),
    db: dbStates[mongoose.connection.readyState],
    timestamp: new Date().toISOString(),
  });
});

// Documentación interactiva OpenAPI / Swagger UI
router.get('/openapi.json', (req, res) => res.json(openApiSpec));
router.use('/docs', swaggerUi.serve, swaggerUi.setup(openApiSpec));

router.use('/auth', authRoutes);
router.use('/categories', categoryRoutes);
router.use('/users', userRoutes);
router.use('/events', eventRoutes);
router.use('/uploads', uploadRoutes);
router.use('/reservations', reservationRoutes);
router.use('/tickets', ticketRoutes);
router.use('/reviews', reviewRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/reports', reportRoutes);

export default router;
