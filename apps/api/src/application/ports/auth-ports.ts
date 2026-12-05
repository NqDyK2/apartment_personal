import type { AuthSession } from '@motel/shared';

export interface LandlordAccountRecord {
  id: number;
  username: string;
  passwordHash: string;
  displayName: string;
}

export interface LandlordRepositoryPort {
  findByUsername(username: string): Promise<LandlordAccountRecord | null>;
  ensureSeedAccount(seed: {
    username: string;
    passwordHash: string;
    displayName: string;
  }): Promise<LandlordAccountRecord>;
}

export interface PasswordHasherPort {
  hash(plainText: string): string;
  verify(plainText: string, storedHash: string): boolean;
}

export interface SessionTokenPort {
  sign(session: AuthSession): string;
  verify(token: string): AuthSession | null;
}
