import { createApp } from './app';
import { config, validateConfig } from './config';
import { logger } from './config/logger';
import { disconnectPrisma } from './prisma/client';
import { startScheduler, stopScheduler } from './scheduler';

/**
 * Application entry point.
 *
 * Startup sequence:
 * 1. Validate configuration
 * 2. Create Express app
 * 3. Start HTTP server
 * 4. Start cron scheduler
 * 5. Register graceful shutdown handlers
 */
async function main(): Promise<void> {
  try {
    // Validate environment configuration
    validateConfig();
    logger.info('Configuration validated', { env: config.env });

    // Create Express application
    const app = createApp();

    // Start HTTP server
    const server = app.listen(config.port, () => {
      logger.info(`Server running on port ${config.port}`, {
        env: config.env,
        apiPrefix: config.apiPrefix,
        swagger: `http://localhost:${config.port}/api-docs`,
      });
    });

    // Start scheduled jobs
    startScheduler();

    // ── Graceful Shutdown ─────────────────────────────
    const shutdown = async (signal: string) => {
      logger.info(`Received ${signal}, shutting down gracefully...`);

      // Stop accepting new connections
      server.close(async () => {
        logger.info('HTTP server closed');

        // Stop cron jobs
        stopScheduler();

        // Disconnect database
        await disconnectPrisma();

        logger.info('Shutdown complete');
        process.exit(0);
      });

      // Force exit after 10 seconds
      setTimeout(() => {
        logger.error('Forced shutdown after timeout');
        process.exit(1);
      }, 10000);
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));

    // Handle uncaught exceptions
    process.on('uncaughtException', (error) => {
      logger.error('Uncaught exception', { error: error.message, stack: error.stack });
      process.exit(1);
    });

    process.on('unhandledRejection', (reason) => {
      logger.error('Unhandled rejection', { reason });
      process.exit(1);
    });
  } catch (error) {
    logger.error('Failed to start server', { error });
    process.exit(1);
  }
}

main();
