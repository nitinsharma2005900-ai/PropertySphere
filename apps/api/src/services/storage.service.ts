import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { env } from '../config/env';

const UPLOAD_ROOT = path.resolve(process.cwd(), 'uploads');

export async function ensureUploadRoot() {
  await fs.mkdir(UPLOAD_ROOT, { recursive: true });
}

export async function saveDocumentBuffer(storageKey: string, buffer: Buffer): Promise<void> {
  await ensureUploadRoot();
  const safePath = path.resolve(UPLOAD_ROOT, storageKey.replace(/\.\./g, ''));
  await fs.mkdir(path.dirname(safePath), { recursive: true });
  await fs.writeFile(safePath, buffer);
}

export async function readDocumentBuffer(storageKey: string): Promise<Buffer | null> {
  const safePath = path.resolve(UPLOAD_ROOT, storageKey.replace(/\.\./g, ''));
  try {
    return await fs.readFile(safePath);
  } catch {
    return null;
  }
}

export function generateSignedDownloadToken(documentId: string, userId: string, ttlSeconds = 300): {
  token: string;
  expiresAt: number;
} {
  const expiresAt = Math.floor(Date.now() / 1000) + ttlSeconds;
  const payload = `${documentId}:${userId}:${expiresAt}`;
  const sig = crypto
    .createHmac('sha256', env.SIGNED_URL_SECRET)
    .update(payload)
    .digest('hex');
  return { token: sig, expiresAt };
}

export function verifySignedDownloadToken(documentId: string, userId: string, expiresAt: number, token: string): boolean {
  if (Date.now() / 1000 > expiresAt) return false;
  const payload = `${documentId}:${userId}:${expiresAt}`;
  const expected = crypto
    .createHmac('sha256', env.SIGNED_URL_SECRET)
    .update(payload)
    .digest('hex');
  try {
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(token));
  } catch {
    return false;
  }
}
