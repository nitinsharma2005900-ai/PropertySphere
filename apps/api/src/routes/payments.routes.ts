import { Router } from 'express';
import { z } from 'zod';
import { PaymentStatus, PaymentType, Prisma, RentStatus, UserRole } from '@prisma/client';
import { prisma } from '../config/prisma';
import { requireAuth, requireRole } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { createPaymentOrder, verifyPaymentWebhookSignature } from '../services/payment.service';
import { buildPaymentReceiptPdf } from '../services/pdf.service';
import { recordAuditLog } from '../utils/stateMachine';

const router = Router();

router.get('/rent-schedules', requireAuth, async (req, res, next) => {
  try {
    const role = req.user!.role;
    const where: Prisma.RentScheduleWhereInput =
      role === UserRole.ACTIVE_TENANT || role === UserRole.PROSPECTIVE_TENANT
        ? { lease: { tenantId: req.user!.userId } }
        : role === UserRole.OWNER
          ? { lease: { ownerId: req.user!.userId } }
          : {};

    const schedules = await prisma.rentSchedule.findMany({
      where,
      include: {
        lease: {
          include: {
            unit: { include: { property: { select: { id: true, name: true, city: true } } } },
            tenant: { select: { id: true, fullName: true, email: true } },
          },
        },
      },
      orderBy: { dueDate: 'asc' },
    });
    res.json({ success: true, data: schedules, requestId: req.requestId });
  } catch (err) {
    next(err);
  }
});

router.get('/payments', requireAuth, async (req, res, next) => {
  try {
    const role = req.user!.role;
    const where: Prisma.PaymentWhereInput =
      role === UserRole.ACTIVE_TENANT || role === UserRole.PROSPECTIVE_TENANT
        ? { payerId: req.user!.userId }
        : role === UserRole.OWNER
          ? { lease: { ownerId: req.user!.userId } }
          : {};

    const payments = await prisma.payment.findMany({
      where,
      include: {
        lease: { include: { unit: { include: { property: { select: { id: true, name: true } } } } } },
        payer: { select: { id: true, fullName: true, email: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ success: true, data: payments, requestId: req.requestId });
  } catch (err) {
    next(err);
  }
});

// Idempotent Payment Initiation + Sandbox Completion
router.post('/payments/initiate', requireAuth, async (req, res, next) => {
  try {
    const body = z
      .object({
        leaseId: z.string().uuid(),
        rentScheduleId: z.string().uuid().optional(),
        amountInr: z.number().positive(),
        paymentType: z.nativeEnum(PaymentType).default(PaymentType.RENT),
        idempotencyKey: z.string().min(8).max(100),
      })
      .parse(req.body);

    // Return existing payment if idempotencyKey already processed
    const existing = await prisma.payment.findUnique({ where: { idempotencyKey: body.idempotencyKey } });
    if (existing) {
      return res.json({ success: true, data: existing, idempotentReplay: true, requestId: req.requestId });
    }

    const lease = await prisma.lease.findUnique({ where: { id: body.leaseId } });
    if (!lease) throw new AppError(404, 'NOT_FOUND', 'Lease not found');
    if (lease.tenantId !== req.user!.userId && req.user!.role !== UserRole.ADMIN) {
      throw new AppError(403, 'FORBIDDEN', 'Only the lease tenant can initiate payments');
    }

    if (body.rentScheduleId) {
      const rs = await prisma.rentSchedule.findUnique({ where: { id: body.rentScheduleId } });
      if (!rs || rs.leaseId !== lease.id) {
        throw new AppError(400, 'INVALID_RENT_SCHEDULE', 'Rent schedule does not belong to this lease');
      }
      if (rs.status === RentStatus.PAID) {
        throw new AppError(409, 'ALREADY_PAID', 'This rent period is already paid');
      }
      const totalDue = Number(rs.amountInr) + Number(rs.lateFeeInr) - Number(rs.paidAmountInr);
      if (body.amountInr > totalDue + 0.01) {
        throw new AppError(400, 'AMOUNT_EXCEEDS_DUE', `Payment amount exceeds remaining balance of INR ${totalDue}`);
      }
    }

    const order = await createPaymentOrder(body.amountInr, body.idempotencyKey);
    const payment = await prisma.payment.create({
      data: {
        leaseId: lease.id,
        rentScheduleId: body.rentScheduleId,
        payerId: req.user!.userId,
        amountInr: body.amountInr,
        paymentType: body.paymentType,
        gateway: order.gateway,
        gatewayOrderId: order.orderId,
        idempotencyKey: body.idempotencyKey,
        status: PaymentStatus.INITIATED,
      },
    });

    res.status(201).json({ success: true, data: { payment, order }, requestId: req.requestId });
  } catch (err) {
    next(err);
  }
});

// Confirm / Settle Sandbox Payment inside Transaction
router.post('/payments/:id/confirm-sandbox', requireAuth, async (req, res, next) => {
  try {
    const payment = await prisma.payment.findUnique({ where: { id: String(req.params.id) } });
    if (!payment) throw new AppError(404, 'NOT_FOUND', 'Payment not found');
    if (payment.payerId !== req.user!.userId && req.user!.role !== UserRole.ADMIN) {
      throw new AppError(403, 'FORBIDDEN', 'Not authorized to confirm this payment');
    }
    if (payment.status === PaymentStatus.SUCCEEDED) {
      return res.json({ success: true, data: payment, idempotentReplay: true, requestId: req.requestId });
    }

    const settled = await prisma.$transaction(async (tx) => {
      const updated = await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: PaymentStatus.SUCCEEDED,
          gatewayPaymentId: `pay_demo_${payment.id.slice(0, 8)}`,
          paidAt: new Date(),
        },
      });

      if (payment.rentScheduleId) {
        const rs = await tx.rentSchedule.findUniqueOrThrow({ where: { id: payment.rentScheduleId } });
        const newPaid = Number(rs.paidAmountInr) + Number(payment.amountInr);
        const totalDue = Number(rs.amountInr) + Number(rs.lateFeeInr);
        await tx.rentSchedule.update({
          where: { id: rs.id },
          data: {
            paidAmountInr: newPaid,
            status: newPaid >= totalDue - 0.01 ? RentStatus.PAID : RentStatus.PARTIAL,
          },
        });
      }
      return updated;
    });

    await recordAuditLog({
      actorId: req.user!.userId,
      action: 'PAYMENT_SUCCEEDED',
      entityType: 'Payment',
      entityId: settled.id,
      requestId: req.requestId,
    });

    res.json({ success: true, data: settled, requestId: req.requestId });
  } catch (err) {
    next(err);
  }
});

// Webhook endpoint with HMAC verification
router.post('/payments/webhook', async (req, res, next) => {
  try {
    const sig = req.header('x-razorpay-signature') ?? '';
    const raw = JSON.stringify(req.body);
    if (!verifyPaymentWebhookSignature(raw, sig)) {
      throw new AppError(401, 'INVALID_WEBHOOK_SIGNATURE', 'Webhook signature verification failed');
    }
    res.json({ success: true, received: true, requestId: req.requestId });
  } catch (err) {
    next(err);
  }
});

// Download Payment Receipt PDF
router.get('/payments/:id/receipt', requireAuth, async (req, res, next) => {
  try {
    const payment = await prisma.payment.findUnique({
      where: { id: String(req.params.id) },
      include: {
        payer: true,
        lease: { include: { unit: { include: { property: true } } } },
      },
    });
    if (!payment) throw new AppError(404, 'NOT_FOUND', 'Payment not found');
    const allowed =
      req.user!.role === UserRole.ADMIN ||
      payment.payerId === req.user!.userId ||
      payment.lease.ownerId === req.user!.userId;
    if (!allowed) throw new AppError(403, 'FORBIDDEN', 'Not authorized to download this receipt');

    const pdf = await buildPaymentReceiptPdf({
      paymentId: payment.id,
      payerName: payment.payer.fullName,
      payerEmail: payment.payer.email,
      propertyName: payment.lease.unit.property.name,
      unitNumber: payment.lease.unit.unitNumber,
      amountInr: Number(payment.amountInr),
      paymentType: payment.paymentType,
      gateway: payment.gateway,
      gatewayPaymentId: payment.gatewayPaymentId ?? 'PENDING',
      paidAt: payment.paidAt ?? payment.createdAt,
    });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="receipt-${payment.id.slice(0, 8)}.pdf"`);
    res.send(pdf);
  } catch (err) {
    next(err);
  }
});

// CSV Report Export
router.get('/payments/export/csv', requireAuth, requireRole(UserRole.OWNER, UserRole.ADMIN, UserRole.ACTIVE_TENANT), async (req, res, next) => {
  try {
    const where: Prisma.PaymentWhereInput =
      req.user!.role === UserRole.OWNER
        ? { lease: { ownerId: req.user!.userId } }
        : req.user!.role === UserRole.ACTIVE_TENANT
          ? { payerId: req.user!.userId }
          : {};

    const payments = await prisma.payment.findMany({
      where,
      include: {
        payer: { select: { fullName: true, email: true } },
        lease: { include: { unit: { include: { property: { select: { name: true } } } } } },
      },
      orderBy: { createdAt: 'desc' },
    });

    const header = 'PaymentID,Property,Unit,Payer,Type,AmountINR,Status,Gateway,PaidAt\n';
    const rows = payments
      .map((p) =>
        [
          p.id,
          `"${p.lease.unit.property.name}"`,
          p.lease.unit.unitNumber,
          `"${p.payer.fullName}"`,
          p.paymentType,
          Number(p.amountInr).toFixed(2),
          p.status,
          p.gateway,
          p.paidAt ? p.paidAt.toISOString() : '',
        ].join(',')
      )
      .join('\n');

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="propertysphere-payments.csv"');
    res.send(header + rows);
  } catch (err) {
    next(err);
  }
});

export default router;
