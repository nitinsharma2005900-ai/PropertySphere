import { Router } from 'express';
import { z } from 'zod';
import { Prisma, UserRole } from '@prisma/client';
import { prisma } from '../config/prisma';
import { optionalAuth, requireAuth, requireRole } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { recordAuditLog } from '../utils/stateMachine';

const router = Router();

const createListingSchema = z.object({
  unitId: z.string().uuid(),
  title: z.string().min(5).max(160),
  summary: z.string().min(10).max(1000),
  askingRentInr: z.number().positive(),
  depositInr: z.number().nonnegative(),
  availableFrom: z.coerce.date(),
  isPublished: z.boolean().default(true),
  featured: z.boolean().default(false),
});

router.get('/', optionalAuth, async (req, res, next) => {
  try {
    const city = typeof req.query.city === 'string' ? req.query.city.trim() : undefined;
    const search = typeof req.query.q === 'string' ? req.query.q.trim() : undefined;
    const minRent = req.query.minRent ? Number(req.query.minRent) : undefined;
    const maxRent = req.query.maxRent ? Number(req.query.maxRent) : undefined;
    const bhk = req.query.bhk ? Number(req.query.bhk) : undefined;
    const propertyType = typeof req.query.propertyType === 'string' ? req.query.propertyType : undefined;
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 12));

    const where: Prisma.ListingWhereInput = {
      isPublished: true,
      ...(minRent || maxRent
        ? {
            askingRentInr: {
              ...(minRent ? { gte: minRent } : {}),
              ...(maxRent ? { lte: maxRent } : {}),
            },
          }
        : {}),
      unit: {
        ...(bhk ? { bhk } : {}),
        property: {
          ...(city ? { city: { contains: city, mode: 'insensitive' } } : {}),
          ...(propertyType ? { propertyType: propertyType as Prisma.EnumPropertyTypeFilter } : {}),
        },
      },
      ...(search
        ? {
            OR: [
              { title: { contains: search, mode: 'insensitive' } },
              { summary: { contains: search, mode: 'insensitive' } },
              { unit: { property: { name: { contains: search, mode: 'insensitive' } } } },
              { unit: { property: { locality: { contains: search, mode: 'insensitive' } } } },
              { unit: { property: { city: { contains: search, mode: 'insensitive' } } } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      prisma.listing.findMany({
        where,
        include: {
          unit: {
            include: {
              property: true,
            },
          },
          broker: { select: { id: true, fullName: true, email: true, phone: true } },
        },
        orderBy: [{ featured: 'desc' }, { createdAt: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.listing.count({ where }),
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

router.get('/:id', optionalAuth, async (req, res, next) => {
  try {
    const listing = await prisma.listing.findUnique({
      where: { id: String(req.params.id) },
      include: {
        unit: { include: { property: { include: { owner: { select: { id: true, fullName: true } } } } } },
        broker: { select: { id: true, fullName: true, email: true, phone: true } },
        history: { orderBy: { createdAt: 'desc' } },
      },
    });
    if (!listing) throw new AppError(404, 'NOT_FOUND', 'Listing not found');
    res.json({ success: true, data: listing, requestId: req.requestId });
  } catch (err) {
    next(err);
  }
});

router.post('/', requireAuth, requireRole(UserRole.OWNER, UserRole.BROKER, UserRole.ADMIN), async (req, res, next) => {
  try {
    const body = createListingSchema.parse(req.body);
    const unit = await prisma.unit.findUnique({ where: { id: body.unitId }, include: { property: true } });
    if (!unit) throw new AppError(404, 'NOT_FOUND', 'Unit not found');
    if (req.user!.role === UserRole.OWNER && unit.property.ownerId !== req.user!.userId) {
      throw new AppError(403, 'FORBIDDEN', 'You do not own this unit');
    }

    const listing = await prisma.$transaction(async (tx) => {
      const created = await tx.listing.create({
        data: {
          ...body,
          brokerId: req.user!.role === UserRole.BROKER ? req.user!.userId : null,
        },
      });
      await tx.listingHistory.create({
        data: {
          listingId: created.id,
          changedById: req.user!.userId,
          newRent: body.askingRentInr,
          newState: body.isPublished,
          note: 'Initial listing published',
        },
      });
      return created;
    });

    await recordAuditLog({
      actorId: req.user!.userId,
      action: 'LISTING_CREATED',
      entityType: 'Listing',
      entityId: listing.id,
      requestId: req.requestId,
    });

    res.status(201).json({ success: true, data: listing, requestId: req.requestId });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', requireAuth, requireRole(UserRole.OWNER, UserRole.BROKER, UserRole.ADMIN), async (req, res, next) => {
  try {
    const body = z
      .object({
        askingRentInr: z.number().positive().optional(),
        isPublished: z.boolean().optional(),
        title: z.string().min(5).max(160).optional(),
        note: z.string().max(300).optional(),
      })
      .parse(req.body);

    const existing = await prisma.listing.findUnique({
      where: { id: String(req.params.id) },
      include: { unit: { include: { property: true } } },
    });
    if (!existing) throw new AppError(404, 'NOT_FOUND', 'Listing not found');
    if (req.user!.role === UserRole.OWNER && existing.unit.property.ownerId !== req.user!.userId) {
      throw new AppError(403, 'FORBIDDEN', 'You do not own this listing');
    }

    const updated = await prisma.$transaction(async (tx) => {
      const l = await tx.listing.update({
        where: { id: existing.id },
        data: {
          ...(body.askingRentInr !== undefined ? { askingRentInr: body.askingRentInr } : {}),
          ...(body.isPublished !== undefined ? { isPublished: body.isPublished } : {}),
          ...(body.title !== undefined ? { title: body.title } : {}),
        },
      });
      await tx.listingHistory.create({
        data: {
          listingId: existing.id,
          changedById: req.user!.userId,
          previousRent: existing.askingRentInr,
          newRent: body.askingRentInr ?? existing.askingRentInr,
          previousState: existing.isPublished,
          newState: body.isPublished ?? existing.isPublished,
          note: body.note ?? 'Listing updated',
        },
      });
      return l;
    });

    res.json({ success: true, data: updated, requestId: req.requestId });
  } catch (err) {
    next(err);
  }
});

export default router;
