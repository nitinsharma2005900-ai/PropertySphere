import { ApplicationStatus, LeaseStatus, MaintenanceStatus, Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';

const APPLICATION_TRANSITIONS: Record<ApplicationStatus, ApplicationStatus[]> = {
  SUBMITTED: ['UNDER_REVIEW', 'APPROVED', 'REJECTED', 'WITHDRAWN'],
  UNDER_REVIEW: ['APPROVED', 'REJECTED', 'WITHDRAWN'],
  APPROVED: ['CONTRACT_PENDING', 'WITHDRAWN'],
  CONTRACT_PENDING: ['COMPLETED', 'WITHDRAWN'],
  COMPLETED: [],
  REJECTED: [],
  WITHDRAWN: [],
};

const LEASE_TRANSITIONS: Record<LeaseStatus, LeaseStatus[]> = {
  DRAFT: ['PENDING_SIGNATURE', 'TERMINATED'],
  PENDING_SIGNATURE: ['ACTIVE', 'TERMINATED'],
  ACTIVE: ['RENEWAL_PENDING', 'TERMINATED', 'EXPIRED'],
  RENEWAL_PENDING: ['ACTIVE', 'TERMINATED', 'EXPIRED'],
  TERMINATED: [],
  EXPIRED: [],
};

const MAINTENANCE_TRANSITIONS: Record<MaintenanceStatus, MaintenanceStatus[]> = {
  OPEN: ['ASSIGNED', 'IN_PROGRESS', 'CLOSED'],
  ASSIGNED: ['IN_PROGRESS', 'RESOLVED', 'CLOSED'],
  IN_PROGRESS: ['RESOLVED', 'CLOSED'],
  RESOLVED: ['CLOSED', 'IN_PROGRESS'],
  CLOSED: [],
};

export function canTransitionApplication(from: ApplicationStatus, to: ApplicationStatus): boolean {
  return APPLICATION_TRANSITIONS[from]?.includes(to) ?? false;
}

export function canTransitionLease(from: LeaseStatus, to: LeaseStatus): boolean {
  return LEASE_TRANSITIONS[from]?.includes(to) ?? false;
}

export function canTransitionMaintenance(from: MaintenanceStatus, to: MaintenanceStatus): boolean {
  return MAINTENANCE_TRANSITIONS[from]?.includes(to) ?? false;
}

export function formatInr(amount: number | string | Prisma.Decimal): string {
  const num = typeof amount === 'number' ? amount : Number(amount);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(num);
}

export async function recordAuditLog(params: {
  actorId?: string | null;
  action: string;
  entityType: string;
  entityId: string;
  requestId?: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string;
}) {
  try {
    await prisma.auditLog.create({
      data: {
        actorId: params.actorId ?? null,
        action: params.action,
        entityType: params.entityType,
        entityId: params.entityId,
        requestId: params.requestId,
        metadata: (params.metadata as Prisma.InputJsonValue) ?? undefined,
        ipAddress: params.ipAddress,
      },
    });
  } catch {
    // Audit logging should never crash primary request if secondary
  }
}
