import { Queue } from 'bullmq';
import IORedis from 'ioredis';
import { env } from '../config/env';
import { logger } from '../config/logger';

let queueInstance: Queue | null = null;
let redisAvailable = false;

export function initQueue() {
  if (env.NODE_ENV === 'test') return;
  if (env.QUEUE_ENABLED === 'false') { logger.warn('queue_explicitly_disabled'); return; }
  try {
    const connection = new IORedis(env.REDIS_URL, {
      maxRetriesPerRequest: null,
      lazyConnect: true,
      retryStrategy: () => null, // Don't hang startup if Redis is offline
    });
    connection.on('error', () => {
      redisAvailable = false;
    });
    connection.on('ready', () => {
      redisAvailable = true;
    });
    queueInstance = new Queue('propertysphere-jobs', { connection });
  } catch {
    logger.warn('redis_unavailable_queue_disabled');
  }
}

export async function enqueueJob(name: string, payload: Record<string, unknown>, jobId?: string) {
  if (!queueInstance || !redisAvailable) {
    logger.info('job_skipped_redis_offline', { name, jobId });
    return { queued: false };
  }
  try {
    await queueInstance.add(name, payload, {
      jobId,
      attempts: 3,
      backoff: { type: 'exponential', delay: 2000 },
      removeOnComplete: 100,
      removeOnFail: false,
    });
    return { queued: true };
  } catch (err) {
    logger.warn('job_enqueue_failed', { name, error: err instanceof Error ? err.message : String(err) });
    return { queued: false };
  }
}
