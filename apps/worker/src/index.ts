import dotenv from 'dotenv';
import { Worker, Queue } from 'bullmq';
import IORedis from 'ioredis';
import { PrismaClient, RentStatus } from '@prisma/client';

dotenv.config();

const prisma = new PrismaClient();
const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';
const connection = new IORedis(redisUrl, { maxRetriesPerRequest: null });

export async function processOverdueRentSweep() {
  const now = new Date();
  const overdueSchedules = await prisma.rentSchedule.findMany({
    where: {
      status: { in: [RentStatus.PENDING, RentStatus.PARTIAL] },
      dueDate: { lt: now },
    },
    include: { lease: true },
  });

  let updatedCount = 0;
  for (const rs of overdueSchedules) {
    await prisma.$transaction(async (tx) => {
      await tx.rentSchedule.update({
        where: { id: rs.id },
        data: {
          status: RentStatus.OVERDUE,
          lateFeeInr: Number(rs.lateFeeInr) === 0 ? 2500 : rs.lateFeeInr,
        },
      });
      await tx.notification.create({
        data: {
          userId: rs.lease.tenantId,
          title: `Rent Overdue for ${rs.periodMonth}`,
          message: `Your rent for ${rs.periodMonth} is past due. A late fee may apply.`,
          type: 'WARNING',
          link: '/portal/tenant',
        },
      });
    });
    updatedCount++;
  }
  return { updatedCount };
}

const worker = new Worker(
  'propertysphere-jobs',
  async (job) => {
    console.log(JSON.stringify({ timestamp: new Date().toISOString(), level: 'info', jobId: job.id, name: job.name }));
    if (job.name === 'overdue-rent-sweep') {
      return await processOverdueRentSweep();
    }
    if (job.name === 'send-notification') {
      const { userId, title, message, type, link } = job.data as {
        userId: string;
        title: string;
        message: string;
        type?: string;
        link?: string;
      };
      await prisma.notification.create({
        data: { userId, title, message, type: type ?? 'INFO', link },
      });
      return { delivered: true };
    }
    return { skipped: true };
  },
  { connection, concurrency: 5 }
);

worker.on('failed', async (job, err) => {
  console.error(JSON.stringify({ timestamp: new Date().toISOString(), level: 'error', jobId: job?.id, error: err.message }));
  if (job) {
    await prisma.failedJob.create({
      data: {
        queueName: 'propertysphere-jobs',
        jobId: String(job.id),
        payload: job.data ?? {},
        error: err.message,
        attempts: job.attemptsMade,
      },
    });
  }
});

// Schedule repeatable overdue sweep every hour
const schedulerQueue = new Queue('propertysphere-jobs', { connection });
schedulerQueue.add(
  'overdue-rent-sweep',
  {},
  { repeat: { pattern: '0 * * * *' }, jobId: 'hourly-overdue-rent-sweep' }
).catch((err) => console.error('Failed to schedule sweep:', err));

async function shutdown() {
  await worker.close();
  await schedulerQueue.close();
  await prisma.$disconnect();
  process.exit(0);
}

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
