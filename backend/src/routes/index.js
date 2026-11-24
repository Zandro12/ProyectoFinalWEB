import { Router } from 'express';
import mongoose from 'mongoose';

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

// Los módulos se registran aquí: router.use('/auth', authRoutes), etc.

export default router;
