import crypto from 'node:crypto';
import { AuthSessionSchema, type AuthSession } from '@motel/shared';
import type { PasswordHasherPort, SessionTokenPort } from '../../application/ports/auth-ports';

export class ScryptPasswordHasher implements PasswordHasherPort {
  hash(plainText: string): string {
    const salt = crypto.randomBytes(16).toString('hex');
    const derived = crypto.scryptSync(plainText, salt, 64).toString('hex');
    return `${salt}:${derived}`;
  }

  verify(plainText: string, storedHash: string): boolean {
    const parts = storedHash.split(':');
    if (parts.length !== 2) return false;
    const [salt, expectedHex] = parts;
    if (!salt || !expectedHex) return false;

    const derivedBuf = crypto.scryptSync(plainText, salt, 64);
    const expectedBuf = Buffer.from(expectedHex, 'hex');
    if (derivedBuf.length !== expectedBuf.length) return false;
    return crypto.timingSafeEqual(derivedBuf, expectedBuf);
  }
}

interface TokenEnvelope {
  session: AuthSession;
  exp: number;
}

export class HmacSessionTokenService implements SessionTokenPort {
  private static readonly TTL_MS = 7 * 24 * 60 * 60 * 1000;

  constructor(private readonly secret: string) {}

  sign(session: AuthSession): string {
    const payload: TokenEnvelope = {
      session,
      exp: Date.now() + HmacSessionTokenService.TTL_MS,
    };
    const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
    const sig = crypto.createHmac('sha256', this.secret).update(encoded).digest('base64url');
    return `${encoded}.${sig}`;
  }

  verify(token: string): AuthSession | null {
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [encoded, providedSig] = parts;
    if (!encoded || !providedSig) return null;

    const expectedSig = crypto.createHmac('sha256', this.secret).update(encoded).digest('base64url');
    const a = Buffer.from(providedSig, 'utf8');
    const b = Buffer.from(expectedSig, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return null;
    }

    try {
      const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as TokenEnvelope;
      if (!parsed.exp || Date.now() > parsed.exp) {
        return null;
      }
      const checked = AuthSessionSchema.safeParse(parsed.session);
      return checked.success ? checked.data : null;
    } catch {
      return null;
    }
  }
}
