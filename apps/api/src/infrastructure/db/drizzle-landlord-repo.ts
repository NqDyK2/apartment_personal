import { eq } from 'drizzle-orm';
import type {
  LandlordAccountRecord,
  LandlordRepositoryPort,
} from '../../application/ports/auth-ports';
import { getDb } from './client';
import { landlordAccounts } from './schema';

export class DrizzleLandlordRepository implements LandlordRepositoryPort {
  async findByUsername(username: string): Promise<LandlordAccountRecord | null> {
    const db = getDb();
    const rows = await db
      .select()
      .from(landlordAccounts)
      .where(eq(landlordAccounts.username, username))
      .limit(1);
    return rows[0] ?? null;
  }

  async ensureSeedAccount(seed: {
    username: string;
    passwordHash: string;
    displayName: string;
  }): Promise<LandlordAccountRecord> {
    const existing = await this.findByUsername(seed.username);
    if (existing) {
      return existing;
    }
    const db = getDb();
    const [inserted] = await db
      .insert(landlordAccounts)
      .values({
        username: seed.username,
        passwordHash: seed.passwordHash,
        displayName: seed.displayName,
      })
      .returning();
    if (!inserted) {
      throw new Error('Failed to seed landlord account');
    }
    return inserted;
  }
}
