import { Router } from 'express';
import { z } from 'zod';
import { UserRole } from '@prisma/client';
import { prisma } from '../config/prisma';
import { requireAuth, requireRole } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';

const router = Router();

router.get('/notifications', requireAuth, async (req, res, next) => {
  try {
    const items = await prisma.notification.findMany({
      where: { userId: req.user!.userId },
      orderBy: { createdAt: 'desc' },
      take: 30,
    });
    res.json({ success: true, data: items, requestId: req.requestId });
  } catch (err) {
    next(err);
  }
});

router.patch('/notifications/:id/read', requireAuth, async (req, res, next) => {
  try {
    const notif = await prisma.notification.findUnique({ where: { id: String(req.params.id) } });
    if (!notif || notif.userId !== req.user!.userId) {
      throw new AppError(404, 'NOT_FOUND', 'Notification not found');
    }
    const updated = await prisma.notification.update({
      where: { id: notif.id },
      data: { isRead: true },
    });
    res.json({ success: true, data: updated, requestId: req.requestId });
  } catch (err) {
    next(err);
  }
});

router.get('/admin/users', requireAuth, requireRole(UserRole.ADMIN), async (req, res, next) => {
  try {
    const users = await prisma.user.findMany({
      select: { id: true, email: true, fullName: true, phone: true, role: true, isActive: true, createdAt: true },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ success: true, data: users, requestId: req.requestId });
  } catch (err) {
    next(err);
  }
});

router.patch('/admin/users/:id/status', requireAuth, requireRole(UserRole.ADMIN), async (req, res, next) => {
  try {
    const { isActive } = z.object({ isActive: z.boolean() }).parse(req.body);
    const updated = await prisma.user.update({
      where: { id: String(req.params.id) },
      data: { isActive },
      select: { id: true, email: true, fullName: true, role: true, isActive: true },
    });
    res.json({ success: true, data: updated, requestId: req.requestId });
  } catch (err) {
    next(err);
  }
});

router.get('/audit-logs', requireAuth, requireRole(UserRole.ADMIN), async (req, res, next) => {
  try {
    const logs = await prisma.auditLog.findMany({
      include: { actor: { select: { id: true, fullName: true, email: true, role: true } } },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    res.json({ success: true, data: logs, requestId: req.requestId });
  } catch (err) {
    next(err);
  }
});

export default router;
