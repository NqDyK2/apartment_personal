import { LandlordLoginSchema, TenantRoomLoginSchema } from '@motel/shared';
import { Router, type Response } from 'express';
import { ApplicationError } from '../../application/errors/application-error';
import type { LoginLandlordUseCase, LoginTenantUseCase } from '../../application/use-cases/auth-use-cases';
import type { ListPublicOccupiedRoomsUseCase } from '../../application/use-cases/room-tenancy-use-cases';
import { env } from '../../infrastructure/config/env';
import { SESSION_COOKIE_NAME, type AuthenticatedRequest } from '../middlewares/auth-middleware';
import { createRateLimiter } from '../middlewares/rate-limiter';

export interface AuthRouterDeps {
  loginLandlord: LoginLandlordUseCase;
  loginTenant: LoginTenantUseCase;
  listPublicOccupiedRooms: ListPublicOccupiedRoomsUseCase;
}

function setSessionCookie(res: Response, token: string): void {
  res.cookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.NODE_ENV === 'production',
    path: '/',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

export function createAuthRouter(deps: AuthRouterDeps): Router {
  const router = Router();
  const loginLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    maxRequests: 15,
    keyPrefix: 'auth-login',
    message: 'Bạn đã thử đăng nhập quá nhiều lần. Vui lòng chờ 15 phút rồi thử lại.',
    skip: () => env.NODE_ENV === 'test',
  });

  router.get('/public/rooms', async (_req, res, next) => {
    try {
      const rooms = await deps.listPublicOccupiedRooms.execute();
      res.status(200).json({ rooms });
    } catch (err) {
      next(err);
    }
  });

  router.post('/auth/landlord/login', loginLimiter, async (req, res, next) => {
    try {
      const input = LandlordLoginSchema.parse(req.body);
      const result = await deps.loginLandlord.execute(input);
      setSessionCookie(res, result.token);
      res.status(200).json({ session: result.session, token: result.token });
    } catch (err) {
      next(err);
    }
  });

  router.post('/auth/tenant/login', loginLimiter, async (req, res, next) => {
    try {
      const input = TenantRoomLoginSchema.parse(req.body);
      const result = await deps.loginTenant.execute(input);
      setSessionCookie(res, result.token);
      res.status(200).json({ session: result.session, token: result.token });
    } catch (err) {
      next(err);
    }
  });

  router.post('/auth/logout', (_req, res) => {
    res.clearCookie(SESSION_COOKIE_NAME, {
      httpOnly: true,
      sameSite: 'lax',
      secure: env.NODE_ENV === 'production',
      path: '/',
    });
    res.status(200).json({ ok: true });
  });

  router.get('/auth/me', (req: AuthenticatedRequest, res, next) => {
    if (!req.authSession) {
      next(new ApplicationError('UNAUTHENTICATED', 'Phiên đăng nhập chưa tồn tại hoặc đã hết hạn.', 401));
      return;
    }
    res.status(200).json({ session: req.authSession });
  });

  return router;
}
