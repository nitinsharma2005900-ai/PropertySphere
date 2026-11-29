import { Router } from 'express';
import { z } from 'zod';
import { ApplicationStatus, InquiryStatus, UserRole, VisitStatus } from '@prisma/client';
import { prisma } from '../config/prisma';
import { requireAuth, requireRole } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { canTransitionApplication, recordAuditLog } from '../utils/stateMachine';

const router = Router();

// --- INQUIRIES ---
router.get('/inquiries', requireAuth, async (req, res, next) => {
  try {
    const role = req.user!.role;
    const where =
      role === UserRole.PROSPECTIVE_TENANT || role === UserRole.ACTIVE_TENANT
        ? { prospectId: req.user!.userId }
        : role === UserRole.OWNER
          ? { unit: { property: { ownerId: req.user!.userId } } }
          : {};

    const items = await prisma.inquiry.findMany({
      where,
      include: {
        listing: { select: { id: true, title: true } },
        unit: { include: { property: { select: { id: true, name: true, city: true } } } },
        prospect: { select: { id: true, fullName: true, email: true, phone: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ success: true, data: items, requestId: req.requestId });
  } catch (err) {
    next(err);
  }
});

router.post('/inquiries', requireAuth, async (req, res, next) => {
  try {
    const body = z
      .object({
        listingId: z.string().uuid(),
        message: z.string().min(5).max(1000),
      })
      .parse(req.body);

    const listing = await prisma.listing.findUnique({ where: { id: body.listingId } });
    if (!listing) throw new AppError(404, 'NOT_FOUND', 'Listing not found');

    const inquiry = await prisma.inquiry.create({
      data: {
        listingId: listing.id,
        unitId: listing.unitId,
        prospectId: req.user!.userId,
        brokerId: listing.brokerId,
        message: body.message,
        status: InquiryStatus.NEW,
      },
    });

    if (listing.brokerId) {
      await prisma.notification.create({
        data: {
          userId: listing.brokerId,
          title: 'New Property Inquiry',
          message: `${req.user!.fullName} inquired about ${listing.title}.`,
          type: 'INFO',
          link: '/portal/broker',
        },
      });
    }

    res.status(201).json({ success: true, data: inquiry, requestId: req.requestId });
  } catch (err) {
    next(err);
  }
});

router.patch('/inquiries/:id/status', requireAuth, requireRole(UserRole.BROKER, UserRole.OWNER, UserRole.ADMIN), async (req, res, next) => {
  try {
    const { status } = z.object({ status: z.nativeEnum(InquiryStatus) }).parse(req.body);
    const updated = await prisma.inquiry.update({
      where: { id: String(req.params.id) },
      data: { status },
    });
    res.json({ success: true, data: updated, requestId: req.requestId });
  } catch (err) {
    next(err);
  }
});

// --- SITE VISITS ---
router.get('/visits', requireAuth, async (req, res, next) => {
  try {
    const role = req.user!.role;
    const where =
      role === UserRole.PROSPECTIVE_TENANT || role === UserRole.ACTIVE_TENANT
        ? { prospectId: req.user!.userId }
        : role === UserRole.OWNER
          ? { unit: { property: { ownerId: req.user!.userId } } }
          : {};

    const items = await prisma.siteVisit.findMany({
      where,
      include: {
        unit: { include: { property: { select: { id: true, name: true, locality: true, city: true } } } },
        prospect: { select: { id: true, fullName: true, email: true, phone: true } },
        broker: { select: { id: true, fullName: true } },
      },
      orderBy: { scheduledAt: 'asc' },
    });
    res.json({ success: true, data: items, requestId: req.requestId });
  } catch (err) {
    next(err);
  }
});

router.post('/visits', requireAuth, async (req, res, next) => {
  try {
    const body = z
      .object({
        unitId: z.string().uuid(),
        inquiryId: z.string().uuid().optional(),
        scheduledAt: z.coerce.date(),
        notes: z.string().max(500).optional(),
      })
      .parse(req.body);

    if (body.scheduledAt <= new Date()) {
      throw new AppError(400, 'INVALID_VISIT_TIME', 'Site visit must be scheduled in the future');
    }

    // Prevent conflicting bookings within 45 minutes on the same unit
    const windowStart = new Date(body.scheduledAt.getTime() - 45 * 60 * 1000);
    const windowEnd = new Date(body.scheduledAt.getTime() + 45 * 60 * 1000);
    const conflict = await prisma.siteVisit.findFirst({
      where: {
        unitId: body.unitId,
        status: VisitStatus.SCHEDULED,
        scheduledAt: { gte: windowStart, lte: windowEnd },
      },
    });
    if (conflict) {
      throw new AppError(409, 'VISIT_CONFLICT', 'Another site visit is already scheduled within 45 minutes for this unit');
    }

    const visit = await prisma.siteVisit.create({
      data: {
        unitId: body.unitId,
        inquiryId: body.inquiryId,
        prospectId: req.user!.userId,
        scheduledAt: body.scheduledAt,
        notes: body.notes,
        status: VisitStatus.SCHEDULED,
      },
    });
    res.status(201).json({ success: true, data: visit, requestId: req.requestId });
  } catch (err) {
    next(err);
  }
});

router.patch('/visits/:id/status', requireAuth, async (req, res, next) => {
  try {
    const { status } = z.object({ status: z.nativeEnum(VisitStatus) }).parse(req.body);
    const visit = await prisma.siteVisit.findUnique({ where: { id: String(req.params.id) } });
    if (!visit) throw new AppError(404, 'NOT_FOUND', 'Site visit not found');

    if (
      req.user!.role === UserRole.PROSPECTIVE_TENANT &&
      visit.prospectId !== req.user!.userId
    ) {
      throw new AppError(403, 'FORBIDDEN', 'Cannot modify another user visit');
    }

    const updated = await prisma.siteVisit.update({
      where: { id: visit.id },
      data: { status },
    });
    res.json({ success: true, data: updated, requestId: req.requestId });
  } catch (err) {
    next(err);
  }
});

// --- APPLICATIONS ---
router.get('/applications', requireAuth, async (req, res, next) => {
  try {
    const role = req.user!.role;
    const where =
      role === UserRole.PROSPECTIVE_TENANT || role === UserRole.ACTIVE_TENANT
        ? { applicantId: req.user!.userId }
        : role === UserRole.OWNER
          ? { unit: { property: { ownerId: req.user!.userId } } }
          : {};

    const items = await prisma.application.findMany({
      where,
      include: {
        unit: { include: { property: true } },
        listing: { select: { id: true, title: true } },
        applicant: { select: { id: true, fullName: true, email: true, phone: true } },
        lease: { select: { id: true, status: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ success: true, data: items, requestId: req.requestId });
  } catch (err) {
    next(err);
  }
});

router.post('/applications', requireAuth, async (req, res, next) => {
  try {
    const body = z
      .object({
        listingId: z.string().uuid(),
        moveInDate: z.coerce.date(),
        leaseTermMonths: z.number().int().min(3).max(60),
        monthlyIncomeInr: z.number().positive(),
        employmentInfo: z.string().min(3).max(200),
        notes: z.string().max(500).optional(),
      })
      .parse(req.body);

    const listing = await prisma.listing.findUnique({
      where: { id: body.listingId },
      include: { unit: true },
    });
    if (!listing) throw new AppError(404, 'NOT_FOUND', 'Listing not found');
    if (listing.unit.status === 'OCCUPIED' || listing.unit.status === 'MAINTENANCE') {
      throw new AppError(409, 'UNIT_UNAVAILABLE', `Unit is currently ${listing.unit.status} and cannot accept applications`);
    }

    // Prevent duplicate active applications by the same user for the same unit
    const duplicate = await prisma.application.findFirst({
      where: {
        unitId: listing.unitId,
        applicantId: req.user!.userId,
        status: { in: ['SUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'CONTRACT_PENDING'] },
      },
    });
    if (duplicate) {
      throw new AppError(409, 'DUPLICATE_APPLICATION', 'You already have an active application for this unit');
    }

    const app = await prisma.application.create({
      data: {
        unitId: listing.unitId,
        listingId: listing.id,
        applicantId: req.user!.userId,
        brokerId: listing.brokerId,
        moveInDate: body.moveInDate,
        leaseTermMonths: body.leaseTermMonths,
        monthlyIncomeInr: body.monthlyIncomeInr,
        employmentInfo: body.employmentInfo,
        notes: body.notes,
        status: ApplicationStatus.SUBMITTED,
      },
    });

    await recordAuditLog({
      actorId: req.user!.userId,
      action: 'APPLICATION_SUBMITTED',
      entityType: 'Application',
      entityId: app.id,
      requestId: req.requestId,
    });

    res.status(201).json({ success: true, data: app, requestId: req.requestId });
  } catch (err) {
    next(err);
  }
});

router.patch('/applications/:id/status', requireAuth, async (req, res, next) => {
  try {
    const body = z
      .object({
        status: z.nativeEnum(ApplicationStatus),
        rejectionReason: z.string().max(400).optional(),
      })
      .parse(req.body);

    const existing = await prisma.application.findUnique({
      where: { id: String(req.params.id) },
      include: { unit: { include: { property: true } } },
    });
    if (!existing) throw new AppError(404, 'NOT_FOUND', 'Application not found');

    // Authorization: applicant can only WITHDRAW; owner/broker/admin can review/approve/reject
    if (body.status === ApplicationStatus.WITHDRAWN) {
      if (existing.applicantId !== req.user!.userId && req.user!.role !== UserRole.ADMIN) {
        throw new AppError(403, 'FORBIDDEN', 'Only the applicant can withdraw this application');
      }
    } else {
      if (!([UserRole.OWNER, UserRole.BROKER, UserRole.ADMIN] as UserRole[]).includes(req.user!.role)) {
        throw new AppError(403, 'FORBIDDEN', 'Insufficient permissions to review applications');
      }
      if (req.user!.role === UserRole.OWNER && existing.unit.property.ownerId !== req.user!.userId) {
        throw new AppError(403, 'FORBIDDEN', 'You do not own this property');
      }
    }

    if (!canTransitionApplication(existing.status, body.status)) {
      throw new AppError(
        400,
        'INVALID_STATE_TRANSITION',
        `Cannot transition application from ${existing.status} to ${body.status}`
      );
    }

    const updated = await prisma.application.update({
      where: { id: existing.id },
      data: {
        status: body.status,
        reviewedById: req.user!.userId,
        reviewedAt: new Date(),
        rejectionReason: body.rejectionReason,
      },
    });

    await prisma.notification.create({
      data: {
        userId: existing.applicantId,
        title: `Application ${body.status}`,
        message: `Your application for unit ${existing.unit.unitNumber} is now ${body.status}.`,
        type: body.status === ApplicationStatus.APPROVED ? 'SUCCESS' : 'INFO',
        link: '/portal/prospect',
      },
    });

    res.json({ success: true, data: updated, requestId: req.requestId });
  } catch (err) {
    next(err);
  }
});

export default router;
