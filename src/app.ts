import express, { Application } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import rateLimit from 'express-rate-limit';
import swaggerUi from 'swagger-ui-express';
import { config } from './config';
import { errorHandler } from './middleware/errorHandler';
import { logger } from './config/logger';
import { apiRouter } from './routes';
import { swaggerSpec } from './docs/swagger';
import { successResponse } from './utils/response';

/**
 * Creates and configures the Express application.
 *
 * Middleware order matters:
 * 1. Security headers (helmet)
 * 2. CORS
 * 3. Body parsing
 * 4. Compression
 * 5. Rate limiting
 * 6. Request logging
 * 7. Routes
 * 8. Error handler (must be last)
 */
export function createApp(): Application {
  const app = express();

  // ── Security ──────────────────────────────────────
  app.use(helmet());
  app.use(
    cors({
      origin: config.isProduction ? [] : '*',
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    }),
  );

  // ── Body Parsing ──────────────────────────────────
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true }));

  // ── Compression ───────────────────────────────────
  app.use(compression());

  // ── Rate Limiting ─────────────────────────────────
  app.use(
    rateLimit({
      windowMs: config.rateLimit.windowMs,
      max: config.rateLimit.maxRequests,
      standardHeaders: true,
      legacyHeaders: false,
      message: { success: false, error: { code: 'RATE_LIMITED', message: 'Too many requests' } },
    }),
  );

  // ── Request Logging ───────────────────────────────
  app.use((req, _res, next) => {
    logger.info(`${req.method} ${req.path}`, {
      ip: req.ip,
      userAgent: req.get('User-Agent'),
    });
    next();
  });

  // ── Health Check ──────────────────────────────────
  app.get('/health', (_req, res) => {
    res.json(
      successResponse({
        status: 'healthy',
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        environment: config.env,
      }),
    );
  });

  // ── Metrics ───────────────────────────────────────
  app.get('/metrics', (_req, res) => {
    const memUsage = process.memoryUsage();
    res.json(
      successResponse({
        uptime: process.uptime(),
        memory: {
          rss: `${Math.round(memUsage.rss / 1024 / 1024)}MB`,
          heapUsed: `${Math.round(memUsage.heapUsed / 1024 / 1024)}MB`,
          heapTotal: `${Math.round(memUsage.heapTotal / 1024 / 1024)}MB`,
        },
        pid: process.pid,
        nodeVersion: process.version,
      }),
    );
  });

  // ── Swagger Docs ──────────────────────────────────
  app.use(
    '/api-docs',
    swaggerUi.serve,
    swaggerUi.setup(swaggerSpec, {
      customCss: '.swagger-ui .topbar { display: none }',
      customSiteTitle: 'Payout System API Docs',
    }),
  );

  // ── API Routes ────────────────────────────────────
  app.use(config.apiPrefix, apiRouter);

  // ── 404 Handler ───────────────────────────────────
  app.use((_req, res) => {
    res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Route not found' },
    });
  });

  // ── Global Error Handler (must be last) ───────────
  app.use(errorHandler);

  return app;
}
