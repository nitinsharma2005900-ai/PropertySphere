import { Router } from 'express';
import { z } from 'zod';
import { PropertyType, UnitStatus, UserRole } from '@prisma/client';
import { prisma } from '../config/prisma';
import { requireAuth, requireRole } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { recordAuditLog } from '../utils/stateMachine';

const router = Router();

const createPropertySchema = z.object({
  name: z.string().min(2).max(120),
  propertyType: z.nativeEnum(PropertyType),
  address: z.string().min(5).max(250),
  locality: z.string().min(2).max(100),
  city: z.string().min(2).max(80),
  state: z.string().min(2).max(80),
  pincode: z.string().regex(/^\d{6}$/, 'Pincode must be 6 digits'),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  description: z.string().min(10).max(2000),
  amenities: z.array(z.string()).default([]),
  images: z.array(z.string().url()).default([]),
  valuationInr: z.number().positive(),
  yearBuilt: z.number().int().min(1900).max(2030).optional(),
});

const createUnitSchema = z.object({
  unitNumber: z.string().min(1).max(40),
  floor: z.number().int().min(0).max(150),
  bhk: z.number().int().min(1).max(20),
  bathrooms: z.number().int().min(1).max(20).default(2),
  areaSqFt: z.number().int().positive(),
  furnishing: z.string().min(2).max(60).default('Semi-Furnished'),
  monthlyRentInr: z.number().positive(),
  depositInr: z.number().nonnegative(),
});

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
    const where =
      req.user!.role === UserRole.OWNER
        ? { ownerId: req.user!.userId }
        : req.user!.role === UserRole.ADMIN || req.user!.role === UserRole.BROKER || req.user!.role === UserRole.FACILITY_MANAGER
          ? {}
          : { isActive: true };

    const [items, total] = await Promise.all([
      prisma.property.findMany({
        where,
        include: {
          owner: { select: { id: true, fullName: true, email: true } },
          units: true,
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.property.count({ where }),
    ]);

    res.json({
      success: true,
      data: { items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } },
      requestId: req.requestId,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', requireAuth, async (req, res, next) => {
  try {
    const property = await prisma.property.findUnique({
      where: { id: String(req.params.id) },
      include: {
        owner: { select: { id: true, fullName: true, email: true, phone: true } },
        units: { include: { listings: { take: 1, orderBy: { createdAt: 'desc' } } } },
      },
    });
    if (!property) throw new AppError(404, 'NOT_FOUND', 'Property not found');

    if (req.user!.role === UserRole.OWNER && property.ownerId !== req.user!.userId) {
      throw new AppError(403, 'FORBIDDEN', 'You do not own this property');
    }

    res.json({ success: true, data: property, requestId: req.requestId });
  } catch (err) {
    next(err);
  }
});

router.post('/', requireAuth, requireRole(UserRole.OWNER, UserRole.ADMIN), async (req, res, next) => {
  try {
    const body = createPropertySchema.parse(req.body);
    const property = await prisma.property.create({
      data: {
        ...body,
        ownerId: req.user!.userId,
      },
    });

    await recordAuditLog({
      actorId: req.user!.userId,
      action: 'PROPERTY_CREATED',
      entityType: 'Property',
      entityId: property.id,
      requestId: req.requestId,
    });

    res.status(201).json({ success: true, data: property, requestId: req.requestId });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/units', requireAuth, requireRole(UserRole.OWNER, UserRole.ADMIN), async (req, res, next) => {
  try {
    const property = await prisma.property.findUnique({ where: { id: String(req.params.id) } });
    if (!property) throw new AppError(404, 'NOT_FOUND', 'Property not found');
    if (req.user!.role === UserRole.OWNER && property.ownerId !== req.user!.userId) {
      throw new AppError(403, 'FORBIDDEN', 'You do not own this property');
    }

    const body = createUnitSchema.parse(req.body);
    const unit = await prisma.unit.create({
      data: {
        ...body,
        propertyId: property.id,
        status: UnitStatus.AVAILABLE,
      },
    });

    await recordAuditLog({
      actorId: req.user!.userId,
      action: 'UNIT_CREATED',
      entityType: 'Unit',
      entityId: unit.id,
      requestId: req.requestId,
    });

    res.status(201).json({ success: true, data: unit, requestId: req.requestId });
  } catch (err) {
    next(err);
  }
});

router.patch('/units/:unitId/status', requireAuth, requireRole(UserRole.OWNER, UserRole.FACILITY_MANAGER, UserRole.ADMIN), async (req, res, next) => {
  try {
    const { status } = z.object({ status: z.nativeEnum(UnitStatus) }).parse(req.body);
    const unit = await prisma.unit.findUnique({
      where: { id: String(req.params.unitId) },
      include: { property: true },
    });
    if (!unit) throw new AppError(404, 'NOT_FOUND', 'Unit not found');
    if (req.user!.role === UserRole.OWNER && unit.property.ownerId !== req.user!.userId) {
      throw new AppError(403, 'FORBIDDEN', 'You do not own this unit');
    }

    const updated = await prisma.unit.update({
      where: { id: unit.id },
      data: { status },
    });
    res.json({ success: true, data: updated, requestId: req.requestId });
  } catch (err) {
    next(err);
  }
});

export default router;
