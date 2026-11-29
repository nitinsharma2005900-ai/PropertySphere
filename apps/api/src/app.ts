import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import swaggerUi from 'swagger-ui-express';
import { env } from './config/env';
import { prisma } from './config/prisma';
import { requestIdMiddleware } from './middleware/requestId';
import { errorHandler } from './middleware/errorHandler';
import { openApiSpec } from './docs/openapi';
import authRoutes from './routes/auth.routes';
import propertiesRoutes from './routes/properties.routes';
import listingsRoutes from './routes/listings.routes';
import lifecycleRoutes from './routes/lifecycle.routes';
import leasesRoutes from './routes/leases.routes';
import paymentsRoutes from './routes/payments.routes';
import maintenanceRoutes from './routes/maintenance.routes';
import documentsRoutes from './routes/documents.routes';
import notificationsRoutes from './routes/notifications.routes';
import analyticsRoutes from './routes/analytics.routes';

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: env.CORS_ORIGINS.split(',').map((o) => o.trim()),
      credentials: true,
    })
  );
  app.use(compression());
  app.use(express.json({ limit: '2mb' }));
  app.use(cookieParser());
  app.use(requestIdMiddleware);

  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: env.NODE_ENV === 'test' ? 5000 : 300,
    standardHeaders: true,
    legacyHeaders: false,
  });
  app.use('/api', limiter);

  // Health & Readiness endpoints
  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', service: 'propertysphere-api', timestamp: new Date().toISOString() });
  });

  app.get('/ready', async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.json({ status: 'ready', database: 'connected' });
    } catch {
      res.status(503).json({ status: 'not_ready', database: 'disconnected' });
    }
  });

  // Swagger / OpenAPI Documentation
  app.get('/api/openapi.json', (_req, res) => res.json(openApiSpec));
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openApiSpec));

  // API v1 Routes
  app.use('/api/v1/auth', authRoutes);
  app.use('/api/v1/properties', propertiesRoutes);
  app.use('/api/v1/listings', listingsRoutes);
  app.use('/api/v1/lifecycle', lifecycleRoutes);
  app.use('/api/v1/leases', leasesRoutes);
  app.use('/api/v1/finance', paymentsRoutes);
  app.use('/api/v1/maintenance', maintenanceRoutes);
  app.use('/api/v1/documents', documentsRoutes);
  app.use('/api/v1', notificationsRoutes);
  app.use('/api/v1/analytics', analyticsRoutes);

  app.use((req, res) => {
    res.status(404).json({
      success: false,
      error: { code: 'ROUTE_NOT_FOUND', message: `Route ${req.method} ${req.originalUrl} not found` },
      requestId: req.requestId,
    });
  });

  app.use(errorHandler);
  return app;
}

// Vercel's Express preset detects src/app.ts as the entrypoint.
// Keep the named factory for isolated tests and expose an actual handler for deployment.
export default createApp();
