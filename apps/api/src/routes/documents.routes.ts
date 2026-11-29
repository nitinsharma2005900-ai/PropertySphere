import { Router } from 'express';
import multer from 'multer';
import crypto from 'crypto';
import { z } from 'zod';
import { DocumentCategory, UserRole } from '@prisma/client';
import { prisma } from '../config/prisma';
import { requireAuth } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import {
  generateSignedDownloadToken,
  readDocumentBuffer,
  saveDocumentBuffer,
  verifySignedDownloadToken,
} from '../services/storage.service';

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB
});

async function canAccessDocument(doc: {
  uploadedById: string;
  leaseId: string | null;
  propertyId: string | null;
  isPrivate: boolean;
}, user: { userId: string; role: UserRole }): Promise<boolean> {
  if (user.role === UserRole.ADMIN) return true;
  if (!doc.isPrivate) return true;
  if (doc.uploadedById === user.userId) return true;

  if (doc.leaseId) {
    const lease = await prisma.lease.findUnique({ where: { id: doc.leaseId } });
    if (lease && (lease.tenantId === user.userId || lease.ownerId === user.userId || lease.brokerId === user.userId)) {
      return true;
    }
  }
  if (doc.propertyId) {
    const prop = await prisma.property.findUnique({ where: { id: doc.propertyId } });
    if (prop && prop.ownerId === user.userId) return true;
  }
  return false;
}

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const allDocs = await prisma.document.findMany({
      include: { uploadedBy: { select: { id: true, fullName: true } } },
      orderBy: { createdAt: 'desc' },
    });

    const visible: typeof allDocs = [];
    for (const d of allDocs) {
      if (await canAccessDocument(d, req.user!)) {
        visible.push(d);
      }
    }
    res.json({ success: true, data: visible, requestId: req.requestId });
  } catch (err) {
    next(err);
  }
});

router.post('/', requireAuth, upload.single('file'), async (req, res, next) => {
  try {
    const body = z
      .object({
        title: z.string().min(2).max(160),
        category: z.nativeEnum(DocumentCategory),
        propertyId: z.string().uuid().optional(),
        unitId: z.string().uuid().optional(),
        leaseId: z.string().uuid().optional(),
        isPrivate: z.coerce.boolean().default(true),
      })
      .parse(req.body);

    const fileBuffer = req.file?.buffer ?? Buffer.from(`PropertySphere Document: ${body.title}\nUploaded: ${new Date().toISOString()}`);
    const mimeType = req.file?.mimetype ?? 'application/pdf';
    const storageKey = `docs/${req.user!.userId}/${crypto.randomUUID()}-${(req.file?.originalname ?? 'document.pdf').replace(/[^a-zA-Z0-9._-]/g, '_')}`;

    await saveDocumentBuffer(storageKey, fileBuffer);

    const doc = await prisma.document.create({
      data: {
        title: body.title,
        category: body.category,
        propertyId: body.propertyId,
        unitId: body.unitId,
        leaseId: body.leaseId,
        uploadedById: req.user!.userId,
        storageKey,
        mimeType,
        sizeBytes: fileBuffer.length,
        isPrivate: body.isPrivate,
      },
    });

    res.status(201).json({ success: true, data: doc, requestId: req.requestId });
  } catch (err) {
    next(err);
  }
});

// Generate expiring signed download URL (5-minute TTL)
router.get('/:id/signed-url', requireAuth, async (req, res, next) => {
  try {
    const doc = await prisma.document.findUnique({ where: { id: String(req.params.id) } });
    if (!doc) throw new AppError(404, 'NOT_FOUND', 'Document not found');

    const allowed = await canAccessDocument(doc, req.user!);
    if (!allowed) {
      throw new AppError(403, 'FORBIDDEN', 'You are not authorized to access this private document');
    }

    const { token, expiresAt } = generateSignedDownloadToken(doc.id, req.user!.userId, 300);
    const url = `/api/v1/documents/${doc.id}/download?uid=${req.user!.userId}&expires=${expiresAt}&token=${token}`;
    res.json({ success: true, data: { url, expiresAt }, requestId: req.requestId });
  } catch (err) {
    next(err);
  }
});

// Authorized Download with Expiring HMAC Token
router.get('/:id/download', async (req, res, next) => {
  try {
    const uid = String(req.query.uid ?? '');
    const expires = Number(req.query.expires ?? 0);
    const token = String(req.query.token ?? '');

    if (!uid || !expires || !token || !verifySignedDownloadToken(String(req.params.id), uid, expires, token)) {
      throw new AppError(403, 'INVALID_OR_EXPIRED_URL', 'Signed document URL is invalid or expired');
    }

    const doc = await prisma.document.findUnique({ where: { id: String(req.params.id) } });
    if (!doc) throw new AppError(404, 'NOT_FOUND', 'Document not found');

    const buf = (await readDocumentBuffer(doc.storageKey)) ?? Buffer.from(`PropertySphere Sandbox Document: ${doc.title}`);
    res.setHeader('Content-Type', doc.mimeType);
    res.setHeader('Content-Disposition', `attachment; filename="${doc.title.replace(/[^a-zA-Z0-9._-]/g, '_')}.pdf"`);
    res.send(buf);
  } catch (err) {
    next(err);
  }
});

export default router;
