import { Router } from 'express';
import { z } from 'zod';
import { MaintenancePriority, MaintenanceStatus, Prisma, UserRole } from '@prisma/client';
import { prisma } from '../config/prisma';
import { requireAuth, requireRole } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { canTransitionMaintenance, recordAuditLog } from '../utils/stateMachine';

const router = Router();

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const role = req.user!.role;
    const where: Prisma.MaintenanceRequestWhereInput =
      role === UserRole.ACTIVE_TENANT || role === UserRole.PROSPECTIVE_TENANT
        ? { reporterId: req.user!.userId }
        : role === UserRole.OWNER
          ? { property: { ownerId: req.user!.userId } }
          : {};

    const items = await prisma.maintenanceRequest.findMany({
      where,
      include: {
        property: { select: { id: true, name: true, city: true } },
        unit: { select: { id: true, unitNumber: true } },
        reporter: { select: { id: true, fullName: true, email: true } },
        assignee: { select: { id: true, fullName: true, email: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ success: true, data: items, requestId: req.requestId });
  } catch (err) {
    next(err);
  }
});

router.post('/', requireAuth, async (req, res, next) => {
  try {
    const body = z
      .object({
        unitId: z.string().uuid(),
        title: z.string().min(4).max(140),
        description: z.string().min(10).max(1500),
        category: z.string().min(2).max(60),
        priority: z.nativeEnum(MaintenancePriority).default(MaintenancePriority.MEDIUM),
        estimatedCostInr: z.number().nonnegative().optional(),
      })
      .parse(req.body);

    const unit = await prisma.unit.findUnique({ where: { id: body.unitId } });
    if (!unit) throw new AppError(404, 'NOT_FOUND', 'Unit not found');

    const created = await prisma.maintenanceRequest.create({
      data: {
        propertyId: unit.propertyId,
        unitId: unit.id,
        reporterId: req.user!.userId,
        title: body.title,
        description: body.description,
        category: body.category,
        priority: body.priority,
        estimatedCostInr: body.estimatedCostInr,
        status: MaintenanceStatus.OPEN,
      },
    });

    await recordAuditLog({
      actorId: req.user!.userId,
      action: 'MAINTENANCE_CREATED',
      entityType: 'MaintenanceRequest',
      entityId: created.id,
      requestId: req.requestId,
    });

    res.status(201).json({ success: true, data: created, requestId: req.requestId });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/status', requireAuth, requireRole(UserRole.FACILITY_MANAGER, UserRole.OWNER, UserRole.ADMIN), async (req, res, next) => {
  try {
    const body = z
      .object({
        status: z.nativeEnum(MaintenanceStatus),
        assigneeId: z.string().uuid().optional(),
        actualCostInr: z.number().nonnegative().optional(),
      })
      .parse(req.body);

    const existing = await prisma.maintenanceRequest.findUnique({
      where: { id: String(req.params.id) },
      include: { property: true },
    });
    if (!existing) throw new AppError(404, 'NOT_FOUND', 'Maintenance request not found');
    if (req.user!.role === UserRole.OWNER && existing.property.ownerId !== req.user!.userId) {
      throw new AppError(403, 'FORBIDDEN', 'You do not own this property');
    }
    if (!canTransitionMaintenance(existing.status, body.status)) {
      throw new AppError(
        400,
        'INVALID_STATE_TRANSITION',
        `Cannot transition maintenance request from ${existing.status} to ${body.status}`
      );
    }

    const updated = await prisma.maintenanceRequest.update({
      where: { id: existing.id },
      data: {
        status: body.status,
        ...(body.assigneeId ? { assigneeId: body.assigneeId } : {}),
        ...(body.actualCostInr !== undefined ? { actualCostInr: body.actualCostInr } : {}),
        ...(body.status === MaintenanceStatus.RESOLVED ? { resolvedAt: new Date() } : {}),
      },
    });

    res.json({ success: true, data: updated, requestId: req.requestId });
  } catch (err) {
    next(err);
  }
});

export default router;
