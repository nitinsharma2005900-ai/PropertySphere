import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app';
import {
  canTransitionApplication,
  canTransitionLease,
  canTransitionMaintenance,
  formatInr,
} from '../src/utils/stateMachine';
import {
  generateSignedDownloadToken,
  verifySignedDownloadToken,
} from '../src/services/storage.service';
import { verifyPaymentWebhookSignature } from '../src/services/payment.service';
import { verifyEsignWebhookSignature } from '../src/services/esign.service';
import crypto from 'crypto';
import { env } from '../src/config/env';

const app = createApp();

describe('PropertySphere Domain State Machines & Security Unit Tests', () => {
  it('enforces valid Application status transitions and blocks invalid jumps', () => {
    expect(canTransitionApplication('SUBMITTED', 'UNDER_REVIEW')).toBe(true);
    expect(canTransitionApplication('UNDER_REVIEW', 'APPROVED')).toBe(true);
    expect(canTransitionApplication('APPROVED', 'CONTRACT_PENDING')).toBe(true);
    expect(canTransitionApplication('REJECTED', 'APPROVED')).toBe(false);
    expect(canTransitionApplication('COMPLETED', 'WITHDRAWN')).toBe(false);
  });

  it('prevents Lease activation directly from DRAFT without PENDING_SIGNATURE', () => {
    expect(canTransitionLease('DRAFT', 'ACTIVE')).toBe(false);
    expect(canTransitionLease('DRAFT', 'PENDING_SIGNATURE')).toBe(true);
    expect(canTransitionLease('PENDING_SIGNATURE', 'ACTIVE')).toBe(true);
    expect(canTransitionLease('TERMINATED', 'ACTIVE')).toBe(false);
  });

  it('enforces Maintenance ticket lifecycle transitions', () => {
    expect(canTransitionMaintenance('OPEN', 'ASSIGNED')).toBe(true);
    expect(canTransitionMaintenance('ASSIGNED', 'IN_PROGRESS')).toBe(true);
    expect(canTransitionMaintenance('IN_PROGRESS', 'RESOLVED')).toBe(true);
    expect(canTransitionMaintenance('CLOSED', 'OPEN')).toBe(false);
  });

  it('formats INR currency accurately', () => {
    expect(formatInr(185000)).toContain('1,85,000');
  });

  it('validates HMAC expiring document download tokens and rejects tampering/expiry', () => {
    const { token, expiresAt } = generateSignedDownloadToken('doc-123', 'user-456', 300);
    expect(verifySignedDownloadToken('doc-123', 'user-456', expiresAt, token)).toBe(true);
    expect(verifySignedDownloadToken('doc-123', 'user-999', expiresAt, token)).toBe(false);
    expect(verifySignedDownloadToken('doc-123', 'user-456', Math.floor(Date.now() / 1000) - 10, token)).toBe(false);
  });

  it('verifies payment and e-sign webhook HMAC signatures', () => {
    const body = JSON.stringify({ event: 'payment.captured', amount: 18500000 });
    const sig = crypto.createHmac('sha256', env.RAZORPAY_WEBHOOK_SECRET).update(body).digest('hex');
    expect(verifyPaymentWebhookSignature(body, sig)).toBe(true);
    expect(verifyPaymentWebhookSignature(body, 'invalid-sig')).toBe(false);

    const esignBody = JSON.stringify({ envelopeId: 'env_1', status: 'SIGNED' });
    const esignSig = crypto.createHmac('sha256', env.ESIGN_WEBHOOK_SECRET).update(esignBody).digest('hex');
    expect(verifyEsignWebhookSignature(esignBody, esignSig)).toBe(true);
  });
});

describe('PropertySphere API Auth, Validation & Failure-Path Tests', () => {
  it('GET /health returns 200 ok', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.headers['x-request-id']).toBeTruthy();
  });

  it('GET /api/openapi.json serves Swagger specification', async () => {
    const res = await request(app).get('/api/openapi.json');
    expect(res.status).toBe(200);
    expect(res.body.openapi).toBe('3.0.3');
  });

  it('rejects unauthenticated access to protected routes (401)', async () => {
    const res = await request(app).get('/api/v1/properties');
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('rejects unauthenticated access to admin audit logs (401)', async () => {
    const res = await request(app).get('/api/v1/audit-logs');
    expect(res.status).toBe(401);
  });

  it('rejects invalid webhook signature on /api/v1/finance/payments/webhook (401)', async () => {
    const res = await request(app)
      .post('/api/v1/finance/payments/webhook')
      .set('x-razorpay-signature', 'tampered')
      .send({ event: 'payment.captured' });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_WEBHOOK_SIGNATURE');
  });

  it('rejects expired/tampered document download signed URL (403)', async () => {
    const res = await request(app).get(
      '/api/v1/documents/doc-123/download?uid=user-1&expires=1000&token=badtoken'
    );
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('INVALID_OR_EXPIRED_URL');
  });

  it('returns safe 404 JSON for unknown routes without stack traces', async () => {
    const res = await request(app).get('/api/v1/nonexistent-endpoint');
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('ROUTE_NOT_FOUND');
    expect(JSON.stringify(res.body)).not.toContain('node_modules');
  });
});
