import { createApp } from './app';
import { env } from './config/env';
import { logger } from './config/logger';
import { prisma } from './config/prisma';
import { initQueue } from './services/queue.service';

const app = createApp();
initQueue();

const server = app.listen(env.PORT, () => {
  logger.info('api_server_started', { port: env.PORT, env: env.NODE_ENV });
});

async function shutdown(signal: string) {
  logger.info('shutdown_initiated', { signal });
  server.close(async () => {
    await prisma.$disconnect();
    logger.info('shutdown_complete');
    process.exit(0);
  });
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
