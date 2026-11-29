import crypto from 'crypto';
import { env } from '../config/env';

export interface EsignEnvelope {
  envelopeId: string;
  status: 'SENT' | 'SIGNED';
  signingUrl: string;
  disclaimer: string;
}

export function createSandboxEsignEnvelope(leaseId: string, tenantEmail: string): EsignEnvelope {
  const envelopeId = `env_sandbox_${crypto.randomBytes(6).toString('hex')}`;
  return {
    envelopeId,
    status: 'SENT',
    signingUrl: `/portal/tenant?esignEnvelope=${envelopeId}&leaseId=${leaseId}&signer=${encodeURIComponent(tenantEmail)}`,
    disclaimer: 'SANDBOX E-SIGNATURE: Non-legally-binding demonstration signature for testing only.',
  };
}

export function verifyEsignWebhookSignature(payload: string, signature: string): boolean {
  if (!signature) return false;
  const expected = crypto
    .createHmac('sha256', env.ESIGN_WEBHOOK_SECRET)
    .update(payload)
    .digest('hex');
  try {
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
  } catch {
    return false;
  }
}
