import { Router } from 'express';
import { z } from 'zod';
import { ApplicationStatus, DepositStatus, LeaseStatus, Prisma, RentStatus, UnitStatus, UserRole } from '@prisma/client';
import { prisma } from '../config/prisma';
import { requireAuth, requireRole, type AuthUser } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { canTransitionLease, recordAuditLog } from '../utils/stateMachine';
import { createSandboxEsignEnvelope } from '../services/esign.service';
import { buildLeaseAgreementPdf } from '../services/pdf.service';

const router = Router();

function requireLeaseManager(user: AuthUser, ownerId: string, brokerId: string | null) {
  if (user.role === UserRole.ADMIN || (user.role === UserRole.OWNER && ownerId === user.userId) || (user.role === UserRole.BROKER && brokerId === user.userId)) return;
  throw new AppError(403, 'FORBIDDEN', 'You are not authorized to manage this lease');
}

function generateRentSchedulesData(leaseId: string, startDate: Date, endDate: Date, monthlyRentInr: number, dueDay: number) {
  const schedules: Array<{
    leaseId: string;
    periodMonth: string;
    dueDate: Date;
    amountInr: number;
    status: RentStatus;
  }> = [];

  const cur = new Date(Date.UTC(startDate.getUTCFullYear(), startDate.getUTCMonth(), 1));
  const end = new Date(Date.UTC(endDate.getUTCFullYear(), endDate.getUTCMonth(), 1));

  while (cur <= end && schedules.length < 60) {
    const year = cur.getUTCFullYear();
    const month = String(cur.getUTCMonth() + 1).padStart(2, '0');
    const periodMonth = `${year}-${month}`;
    const dueDate = new Date(Date.UTC(year, cur.getUTCMonth(), Math.min(dueDay, 28)));
    schedules.push({
      leaseId,
      periodMonth,
      dueDate,
      amountInr: monthlyRentInr,
      status: RentStatus.PENDING,
    });
    cur.setUTCMonth(cur.getUTCMonth() + 1);
  }
  return schedules;
}

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const role = req.user!.role;
    if (role === UserRole.FACILITY_MANAGER) throw new AppError(403, 'FORBIDDEN', 'Facility managers access assigned maintenance records, not the lease directory');
    const where: Prisma.LeaseWhereInput =
      role === UserRole.ACTIVE_TENANT || role === UserRole.PROSPECTIVE_TENANT
        ? { tenantId: req.user!.userId }
        : role === UserRole.OWNER
          ? { ownerId: req.user!.userId }
          : role === UserRole.BROKER
            ? { brokerId: req.user!.userId }
            : {};

    const leases = await prisma.lease.findMany({
      where,
      include: {
        unit: { include: { property: true } },
        tenant: { select: { id: true, fullName: true, email: true, phone: true } },
        owner: { select: { id: true, fullName: true, email: true } },
        deposit: true,
        rentSchedules: { orderBy: { dueDate: 'asc' } },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({ success: true, data: leases, requestId: req.requestId });
  } catch (err) {
    next(err);
  }
});

// Create DRAFT lease from APPROVED application
router.post('/from-application', requireAuth, requireRole(UserRole.OWNER, UserRole.BROKER, UserRole.ADMIN), async (req, res, next) => {
  try {
    const body = z
      .object({
        applicationId: z.string().uuid(),
        startDate: z.coerce.date(),
        endDate: z.coerce.date(),
        monthlyRentInr: z.number().positive().optional(),
        depositInr: z.number().nonnegative().optional(),
        dueDayOfMonth: z.number().int().min(1).max(28).default(5),
      })
      .parse(req.body);

    if (body.endDate <= body.startDate) {
      throw new AppError(400, 'INVALID_DATES', 'Lease endDate must be after startDate');
    }

    const app = await prisma.application.findUnique({
      where: { id: body.applicationId },
      include: { unit: { include: { property: true } }, lease: true },
    });
    if (!app) throw new AppError(404, 'NOT_FOUND', 'Application not found');
    requireLeaseManager(req.user!, app.unit.property.ownerId, app.brokerId);
    if (app.status !== ApplicationStatus.APPROVED && app.status !== ApplicationStatus.CONTRACT_PENDING) {
      throw new AppError(400, 'APPLICATION_NOT_APPROVED', 'Cannot create a lease before application is APPROVED');
    }
    if (app.lease) {
      throw new AppError(409, 'LEASE_ALREADY_EXISTS', 'A lease already exists for this application');
    }

    const lease = await prisma.$transaction(async (tx) => {
      const created = await tx.lease.create({
        data: {
          unitId: app.unitId,
          applicationId: app.id,
          tenantId: app.applicantId,
          ownerId: app.unit.property.ownerId,
          brokerId: app.brokerId,
          startDate: body.startDate,
          endDate: body.endDate,
          monthlyRentInr: body.monthlyRentInr ?? app.unit.monthlyRentInr,
          depositInr: body.depositInr ?? app.unit.depositInr,
          dueDayOfMonth: body.dueDayOfMonth,
          status: LeaseStatus.DRAFT,
        },
      });
      await tx.application.update({
        where: { id: app.id },
        data: { status: ApplicationStatus.CONTRACT_PENDING },
      });
      await tx.unit.update({
        where: { id: app.unitId },
        data: { status: UnitStatus.RESERVED },
      });
      return created;
    });

    await recordAuditLog({
      actorId: req.user!.userId,
      action: 'LEASE_DRAFT_CREATED',
      entityType: 'Lease',
      entityId: lease.id,
      requestId: req.requestId,
    });

    res.status(201).json({ success: true, data: lease, requestId: req.requestId });
  } catch (err) {
    next(err);
  }
});

// Send lease for Sandbox E-Signature (DRAFT -> PENDING_SIGNATURE)
router.post('/:id/send-esign', requireAuth, requireRole(UserRole.OWNER, UserRole.BROKER, UserRole.ADMIN), async (req, res, next) => {
  try {
    const lease = await prisma.lease.findUnique({
      where: { id: String(req.params.id) },
      include: { tenant: true },
    });
    if (!lease) throw new AppError(404, 'NOT_FOUND', 'Lease not found');
    requireLeaseManager(req.user!, lease.ownerId, lease.brokerId);
    if (!canTransitionLease(lease.status, LeaseStatus.PENDING_SIGNATURE)) {
      throw new AppError(400, 'INVALID_STATE_TRANSITION', `Cannot send e-sign from ${lease.status}`);
    }

    const envelope = createSandboxEsignEnvelope(lease.id, lease.tenant.email);
    const updated = await prisma.lease.update({
      where: { id: lease.id },
      data: {
        status: LeaseStatus.PENDING_SIGNATURE,
        esignEnvelopeId: envelope.envelopeId,
        esignStatus: 'SENT',
      },
    });

    await prisma.notification.create({
      data: {
        userId: lease.tenantId,
        title: 'Lease Ready for Sandbox E-Signature',
        message: 'Please review and sign your lease agreement in the Tenant Portal.',
        type: 'INFO',
        link: '/portal/tenant',
      },
    });

    res.json({ success: true, data: { lease: updated, envelope }, requestId: req.requestId });
  } catch (err) {
    next(err);
  }
});

// Tenant completes Sandbox E-Signature
router.post('/:id/complete-esign', requireAuth, async (req, res, next) => {
  try {
    const lease = await prisma.lease.findUnique({ where: { id: String(req.params.id) } });
    if (!lease) throw new AppError(404, 'NOT_FOUND', 'Lease not found');
    if (
      lease.tenantId !== req.user!.userId &&
      req.user!.role !== UserRole.ADMIN
    ) {
      throw new AppError(403, 'FORBIDDEN', 'Only the named tenant can sign this lease');
    }
    if (lease.status !== LeaseStatus.PENDING_SIGNATURE) {
      throw new AppError(400, 'INVALID_STATE', 'Lease must be in PENDING_SIGNATURE state');
    }

    const updated = await prisma.lease.update({
      where: { id: lease.id },
      data: {
        esignStatus: 'SIGNED',
        signedAt: new Date(),
      },
    });

    await recordAuditLog({
      actorId: req.user!.userId,
      action: 'LEASE_ESIGN_COMPLETED',
      entityType: 'Lease',
      entityId: lease.id,
      requestId: req.requestId,
    });

    res.json({ success: true, data: updated, requestId: req.requestId });
  } catch (err) {
    next(err);
  }
});

// Activate Lease (CRITICAL: Enforces e-sign completion + concurrency-safe overlap check)
router.post('/:id/activate', requireAuth, requireRole(UserRole.OWNER, UserRole.BROKER, UserRole.ADMIN), async (req, res, next) => {
  try {
    const lease = await prisma.lease.findUnique({
      where: { id: String(req.params.id) },
      include: { application: true },
    });
    if (!lease) throw new AppError(404, 'NOT_FOUND', 'Lease not found');

    requireLeaseManager(req.user!, lease.ownerId, lease.brokerId);
    if (!canTransitionLease(lease.status, LeaseStatus.ACTIVE)) {
      throw new AppError(400, 'INVALID_STATE_TRANSITION', `Cannot activate lease from ${lease.status}`);
    }
    if (lease.esignStatus !== 'SIGNED') {
      throw new AppError(400, 'CONTRACT_INCOMPLETE', 'Cannot activate lease before e-signature is SIGNED');
    }
    if (lease.application && lease.application.status !== ApplicationStatus.CONTRACT_PENDING && lease.application.status !== ApplicationStatus.APPROVED) {
      throw new AppError(400, 'APPROVAL_INCOMPLETE', 'Application approval and contract steps are incomplete');
    }

    const activated = await prisma.$transaction(async (tx) => {
      // Concurrency-safe check for overlapping active leases on the same unit
      const overlap = await tx.lease.findFirst({
        where: {
          unitId: lease.unitId,
          id: { not: lease.id },
          status: { in: [LeaseStatus.ACTIVE, LeaseStatus.RENEWAL_PENDING] },
          startDate: { lte: lease.endDate },
          endDate: { gte: lease.startDate },
        },
      });
      if (overlap) {
        throw new AppError(409, 'OVERLAPPING_LEASE', 'Unit already has an overlapping active lease for these dates');
      }

      const updatedLease = await tx.lease.update({
        where: { id: lease.id },
        data: { status: LeaseStatus.ACTIVE },
      });

      await tx.unit.update({
        where: { id: lease.unitId },
        data: { status: UnitStatus.OCCUPIED },
      });

      if (lease.applicationId) {
        await tx.application.update({
          where: { id: lease.applicationId },
          data: { status: ApplicationStatus.COMPLETED },
        });
      }

      await tx.user.updateMany({
        where: { id: lease.tenantId, role: UserRole.PROSPECTIVE_TENANT },
        data: { role: UserRole.ACTIVE_TENANT },
      });

      await tx.deposit.upsert({
        where: { leaseId: lease.id },
        update: {},
        create: {
          leaseId: lease.id,
          amountInr: lease.depositInr,
          heldAmountInr: lease.depositInr,
          status: DepositStatus.HELD,
        },
      });

      const schedules = generateRentSchedulesData(
        lease.id,
        lease.startDate,
        lease.endDate,
        Number(lease.monthlyRentInr),
        lease.dueDayOfMonth
      );
      if (schedules.length > 0) {
        await tx.rentSchedule.createMany({ data: schedules, skipDuplicates: true });
      }

      return updatedLease;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

    await recordAuditLog({
      actorId: req.user!.userId,
      action: 'LEASE_ACTIVATED',
      entityType: 'Lease',
      entityId: activated.id,
      requestId: req.requestId,
    });

    res.json({ success: true, data: activated, requestId: req.requestId });
  } catch (err) {
    next(err);
  }
});

// Renew Lease
router.post('/:id/renew', requireAuth, requireRole(UserRole.OWNER, UserRole.BROKER, UserRole.ADMIN), async (req, res, next) => {
  try {
    const body = z
      .object({
        newEndDate: z.coerce.date(),
        newMonthlyRentInr: z.number().positive().optional(),
      })
      .parse(req.body);

    const lease = await prisma.lease.findUnique({ where: { id: String(req.params.id) } });
    if (!lease) throw new AppError(404, 'NOT_FOUND', 'Lease not found');
    requireLeaseManager(req.user!, lease.ownerId, lease.brokerId);
    if (lease.status !== LeaseStatus.ACTIVE) {
      throw new AppError(400, 'INVALID_STATE', 'Only ACTIVE leases can be renewed');
    }
    if (body.newEndDate <= lease.endDate) {
      throw new AppError(400, 'INVALID_DATES', 'New endDate must be after current lease endDate');
    }

    const renewed = await prisma.$transaction(async (tx) => {
      const overlap = await tx.lease.findFirst({
        where: {
          unitId: lease.unitId,
          id: { not: lease.id },
          status: { in: [LeaseStatus.ACTIVE, LeaseStatus.RENEWAL_PENDING] },
          startDate: { lte: body.newEndDate },
          endDate: { gte: lease.startDate },
        },
      });
      if (overlap) {
        throw new AppError(409, 'OVERLAPPING_LEASE', 'Cannot renew: another lease overlaps the extended dates');
      }

      return tx.lease.update({
        where: { id: lease.id },
        data: {
          endDate: body.newEndDate,
          ...(body.newMonthlyRentInr ? { monthlyRentInr: body.newMonthlyRentInr } : {}),
        },
      });
    });

    await recordAuditLog({
      actorId: req.user!.userId,
      action: 'LEASE_RENEWED',
      entityType: 'Lease',
      entityId: renewed.id,
      requestId: req.requestId,
    });

    res.json({ success: true, data: renewed, requestId: req.requestId });
  } catch (err) {
    next(err);
  }
});

// Terminate Lease & Settle Deposit
router.post('/:id/terminate', requireAuth, requireRole(UserRole.OWNER, UserRole.ADMIN), async (req, res, next) => {
  try {
    const body = z
      .object({
        deductionsInr: z.number().nonnegative().default(0),
        notes: z.string().max(400).optional(),
      })
      .parse(req.body);

    const lease = await prisma.lease.findUnique({
      where: { id: String(req.params.id) },
      include: { deposit: true },
    });
    if (!lease) throw new AppError(404, 'NOT_FOUND', 'Lease not found');
    requireLeaseManager(req.user!, lease.ownerId, lease.brokerId);
    if (!canTransitionLease(lease.status, LeaseStatus.TERMINATED)) {
      throw new AppError(400, 'INVALID_STATE_TRANSITION', `Cannot terminate lease from ${lease.status}`);
    }

    const result = await prisma.$transaction(async (tx) => {
      const updated = await tx.lease.update({
        where: { id: lease.id },
        data: { status: LeaseStatus.TERMINATED, terminatedAt: new Date() },
      });

      await tx.unit.update({
        where: { id: lease.unitId },
        data: { status: UnitStatus.AVAILABLE },
      });

      if (lease.deposit) {
        const held = Number(lease.deposit.heldAmountInr);
        const deductions = Math.min(body.deductionsInr, held);
        const refund = held - deductions;
        await tx.deposit.update({
          where: { id: lease.deposit.id },
          data: {
            deductionsInr: deductions,
            refundedInr: refund,
            heldAmountInr: 0,
            status: deductions > 0 ? (refund > 0 ? DepositStatus.PARTIAL_REFUND : DepositStatus.FORFEITED) : DepositStatus.REFUNDED,
            notes: body.notes ?? 'Settled upon lease termination',
          },
        });
      }
      return updated;
    });

    await recordAuditLog({
      actorId: req.user!.userId,
      action: 'LEASE_TERMINATED',
      entityType: 'Lease',
      entityId: result.id,
      requestId: req.requestId,
    });

    res.json({ success: true, data: result, requestId: req.requestId });
  } catch (err) {
    next(err);
  }
});

// Download Lease Agreement PDF
router.get('/:id/pdf', requireAuth, async (req, res, next) => {
  try {
    const lease = await prisma.lease.findUnique({
      where: { id: String(req.params.id) },
      include: {
        unit: { include: { property: true } },
        owner: true,
        tenant: true,
      },
    });
    if (!lease) throw new AppError(404, 'NOT_FOUND', 'Lease not found');

    const allowed =
      req.user!.role === UserRole.ADMIN ||
      lease.ownerId === req.user!.userId ||
      lease.tenantId === req.user!.userId ||
      lease.brokerId === req.user!.userId;
    if (!allowed) throw new AppError(403, 'FORBIDDEN', 'Not authorized to download this lease agreement');

    const pdf = await buildLeaseAgreementPdf({
      leaseId: lease.id,
      propertyName: lease.unit.property.name,
      address: `${lease.unit.property.address}, ${lease.unit.property.city}`,
      unitNumber: lease.unit.unitNumber,
      ownerName: lease.owner.fullName,
      tenantName: lease.tenant.fullName,
      startDate: lease.startDate,
      endDate: lease.endDate,
      monthlyRentInr: Number(lease.monthlyRentInr),
      depositInr: Number(lease.depositInr),
      status: lease.status,
      esignStatus: lease.esignStatus,
    });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="lease-${lease.id.slice(0, 8)}.pdf"`);
    res.send(pdf);
  } catch (err) {
    next(err);
  }
});

export default router;
