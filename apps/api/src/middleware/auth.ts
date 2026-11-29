import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { UserRole } from '@prisma/client';
import { env } from '../config/env';
import { prisma } from '../config/prisma';

export interface AuthUser {
  userId: string;
  email: string;
  role: UserRole;
  fullName: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export function signAccessToken(payload: AuthUser): string {
  return jwt.sign(payload, env.JWT_ACCESS_SECRET, {
    expiresIn: env.JWT_ACCESS_EXPIRES_IN as jwt.SignOptions['expiresIn'],
  });
}

export function signRefreshToken(payload: { userId: string; tokenId: string }): string {
  return jwt.sign(payload, env.JWT_REFRESH_SECRET, {
    expiresIn: env.JWT_REFRESH_EXPIRES_IN as jwt.SignOptions['expiresIn'],
  });
}

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      success: false,
      error: { code: 'UNAUTHORIZED', message: 'Authentication token is required' },
      requestId: req.requestId,
    });
  }

  const token = authHeader.slice(7).trim();
  let decoded: AuthUser;
  try {
    decoded = jwt.verify(token, env.JWT_ACCESS_SECRET, { algorithms: ['HS256'] }) as AuthUser;
    if (!decoded || typeof decoded.userId !== 'string') throw new Error('Invalid subject');
  } catch {
    return res.status(401).json({
      success: false,
      error: { code: 'INVALID_TOKEN', message: 'Invalid or expired access token' },
      requestId: req.requestId,
    });
  }
  try {
    const account = await prisma.user.findUnique({ where: { id: decoded.userId }, select: { id: true, email: true, role: true, fullName: true, isActive: true } });
    if (!account?.isActive) return res.status(401).json({ success: false, error: { code: 'USER_INACTIVE', message: 'User account is inactive or missing' }, requestId: req.requestId });
    req.user = { userId: account.id, email: account.email, fullName: account.fullName, role: account.role };
    return next();
  } catch (error) { return next(error); }
}

export async function optionalAuth(req: Request, _res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    try {
      const decoded = jwt.verify(authHeader.slice(7).trim(), env.JWT_ACCESS_SECRET, { algorithms: ['HS256'] }) as AuthUser;
      if (typeof decoded.userId === 'string') {
        const account = await prisma.user.findUnique({ where: { id: decoded.userId }, select: { id: true, email: true, role: true, fullName: true, isActive: true } });
        if (account?.isActive) req.user = { userId: account.id, email: account.email, fullName: account.fullName, role: account.role };
      }
    } catch {
      // Ignore invalid optional token
    }
  }
  next();
}

export function requireRole(...roles: UserRole[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'Authentication required' },
        requestId: req.requestId,
      });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        error: {
          code: 'FORBIDDEN',
          message: `Access denied for role ${req.user.role}`,
        },
        requestId: req.requestId,
      });
    }
    return next();
  };
}
