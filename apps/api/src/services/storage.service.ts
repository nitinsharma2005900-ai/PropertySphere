import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { env } from '../config/env';
import { prisma } from '../config/prisma';

const UPLOAD_ROOT = path.resolve(process.cwd(), 'uploads');

export async function ensureUploadRoot() {
  await fs.mkdir(UPLOAD_ROOT, { recursive: true });
}

export async function saveDocumentBuffer(storageKey: string, buffer: Buffer): Promise<void> {
  if (env.STORAGE_DRIVER === 'postgres') {
    await prisma.$executeRaw`INSERT INTO document_blobs (storage_key, content) VALUES (${storageKey}, ${buffer}) ON CONFLICT (storage_key) DO UPDATE SET content = EXCLUDED.content`;
    return;
  }
  if (env.STORAGE_DRIVER !== 'local') throw new Error('Configured storage driver is not implemented');
  await ensureUploadRoot();
  const safePath = path.resolve(UPLOAD_ROOT, storageKey.replace(/\.\./g, ''));
  await fs.mkdir(path.dirname(safePath), { recursive: true });
  await fs.writeFile(safePath, buffer);
}

export async function readDocumentBuffer(storageKey: string): Promise<Buffer | null> {
  if (env.STORAGE_DRIVER === 'postgres') {
    const rows = await prisma.$queryRaw<Array<{ content: Buffer }>>`SELECT content FROM document_blobs WHERE storage_key = ${storageKey}`;
    return rows[0] ? Buffer.from(rows[0].content) : null;
  }
  if (env.STORAGE_DRIVER !== 'local') throw new Error('Configured storage driver is not implemented');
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
