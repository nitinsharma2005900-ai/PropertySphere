import { Router } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { UserRole } from '@prisma/client';
import { prisma } from '../config/prisma';
import { env } from '../config/env';
import { requireAuth, signAccessToken, signRefreshToken } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { recordAuditLog } from '../utils/stateMachine';

const router = Router();

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8).max(100),
  fullName: z.string().min(2).max(100),
  phone: z.string().min(7).max(20).optional(),
  role: z.enum(['OWNER', 'BROKER', 'PROSPECTIVE_TENANT', 'FACILITY_MANAGER']).default('PROSPECTIVE_TENANT'),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

function hashToken(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

router.post('/register', async (req, res, next) => {
  try {
    const body = registerSchema.parse(req.body);
    const existing = await prisma.user.findUnique({ where: { email: body.email.toLowerCase() } });
    if (existing) {
      throw new AppError(409, 'EMAIL_EXISTS', 'An account with this email already exists');
    }

    const passwordHash = await bcrypt.hash(body.password, 10);
    const user = await prisma.user.create({
      data: {
        email: body.email.toLowerCase(),
        passwordHash,
        fullName: body.fullName,
        phone: body.phone,
        role: body.role as UserRole,
      },
      select: { id: true, email: true, fullName: true, role: true, phone: true, createdAt: true },
    });

    const accessToken = signAccessToken({
      userId: user.id,
      email: user.email,
      role: user.role,
      fullName: user.fullName,
    });

    const rawRefresh = crypto.randomBytes(32).toString('hex');
    const tokenRecord = await prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(rawRefresh),
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });
    const refreshToken = signRefreshToken({ userId: user.id, tokenId: tokenRecord.id });

    await recordAuditLog({
      actorId: user.id,
      action: 'USER_REGISTERED',
      entityType: 'User',
      entityId: user.id,
      requestId: req.requestId,
      ipAddress: req.ip,
    });

    res.status(201).json({
      success: true,
      data: { user, accessToken, refreshToken },
      requestId: req.requestId,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const body = loginSchema.parse(req.body);
    const user = await prisma.user.findUnique({ where: { email: body.email.toLowerCase() } });
    if (!user || !user.isActive) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
    }

    const valid = await bcrypt.compare(body.password, user.passwordHash);
    if (!valid) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
    }

    const accessToken = signAccessToken({
      userId: user.id,
      email: user.email,
      role: user.role,
      fullName: user.fullName,
    });

    const rawRefresh = crypto.randomBytes(32).toString('hex');
    const tokenRecord = await prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(rawRefresh),
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });
    const refreshToken = signRefreshToken({ userId: user.id, tokenId: tokenRecord.id });

    await recordAuditLog({
      actorId: user.id,
      action: 'USER_LOGIN',
      entityType: 'User',
      entityId: user.id,
      requestId: req.requestId,
      ipAddress: req.ip,
    });

    res.json({
      success: true,
      data: {
        user: {
          id: user.id,
          email: user.email,
          fullName: user.fullName,
          role: user.role,
          phone: user.phone,
        },
        accessToken,
        refreshToken,
      },
      requestId: req.requestId,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/refresh', async (req, res, next) => {
  try {
    const { refreshToken } = z.object({ refreshToken: z.string().min(1) }).parse(req.body);
    let payload: { userId: string; tokenId: string };
    try {
      payload = jwt.verify(refreshToken, env.JWT_REFRESH_SECRET) as { userId: string; tokenId: string };
    } catch {
      throw new AppError(401, 'INVALID_REFRESH_TOKEN', 'Refresh token is invalid or expired');
    }

    const stored = await prisma.refreshToken.findUnique({ where: { id: payload.tokenId } });
    if (!stored || stored.userId !== payload.userId || stored.revokedAt || stored.expiresAt < new Date()) {
      throw new AppError(401, 'TOKEN_REVOKED', 'Refresh token has been revoked or expired');
    }

    const user = await prisma.user.findUnique({ where: { id: payload.userId } });
    if (!user || !user.isActive) {
      throw new AppError(401, 'USER_INACTIVE', 'User account is inactive');
    }

    // Rotate refresh token
    const newRaw = crypto.randomBytes(32).toString('hex');
    const newRecord = await prisma.$transaction(async tx => {
      const revoked = await tx.refreshToken.updateMany({ where: { id: stored.id, userId: user.id, revokedAt: null, expiresAt: { gt: new Date() } }, data: { revokedAt: new Date() } });
      if (revoked.count !== 1) throw new AppError(401, 'TOKEN_REVOKED', 'Refresh token has already been used');
      return tx.refreshToken.create({ data: { userId: user.id, tokenHash: hashToken(newRaw), expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) } });
    });

    const accessToken = signAccessToken({
      userId: user.id,
      email: user.email,
      role: user.role,
      fullName: user.fullName,
    });
    const newRefreshToken = signRefreshToken({ userId: user.id, tokenId: newRecord.id });

    res.json({
      success: true,
      data: { accessToken, refreshToken: newRefreshToken },
      requestId: req.requestId,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/logout', requireAuth, async (req, res, next) => {
  try {
    await prisma.refreshToken.updateMany({
      where: { userId: req.user!.userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    res.json({ success: true, data: { message: 'Logged out and refresh tokens revoked' }, requestId: req.requestId });
  } catch (err) {
    next(err);
  }
});

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.userId },
      select: { id: true, email: true, fullName: true, phone: true, role: true, isActive: true, createdAt: true },
    });
    if (!user) throw new AppError(404, 'NOT_FOUND', 'User not found');
    res.json({ success: true, data: user, requestId: req.requestId });
  } catch (err) {
    next(err);
  }
});

export default router;
