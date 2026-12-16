import type { AuthSession, UserRole } from '@motel/shared';
import type { NextFunction, Request, Response } from 'express';
import { ApplicationError } from '../../application/errors/application-error';
import type { SessionTokenPort } from '../../application/ports/auth-ports';

export const SESSION_COOKIE_NAME = 'motel_session';

export interface AuthenticatedRequest extends Request {
  authSession?: AuthSession;
}

function extractCookieValue(cookieHeader: string | undefined, name: string): string | null {
  if (!cookieHeader) return null;
  const pairs = cookieHeader.split(';');
  for (const pair of pairs) {
    const idx = pair.indexOf('=');
    if (idx === -1) continue;
    const key = pair.slice(0, idx).trim();
    if (key === name) {
      try {
        return decodeURIComponent(pair.slice(idx + 1).trim());
      } catch {
        return null;
      }
    }
  }
  return null;
}

export function extractSessionToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return extractCookieValue(req.headers.cookie, SESSION_COOKIE_NAME);
}

export function createAuthMiddleware(tokenService: SessionTokenPort) {
  return (req: AuthenticatedRequest, _res: Response, next: NextFunction): void => {
    const token = extractSessionToken(req);
    if (token) {
      const session = tokenService.verify(token);
      if (session) {
        req.authSession = session;
      }
    }
    next();
  };
}

export function requireRole(role: UserRole) {
  return (req: AuthenticatedRequest, _res: Response, next: NextFunction): void => {
    if (!req.authSession) {
      next(new ApplicationError('UNAUTHENTICATED', 'Vui lòng đăng nhập để tiếp tục.', 401));
      return;
    }
    if (req.authSession.role !== role) {
      next(new ApplicationError('FORBIDDEN', 'Bạn không có quyền truy cập chức năng này.', 403));
      return;
    }
    next();
  };
}
