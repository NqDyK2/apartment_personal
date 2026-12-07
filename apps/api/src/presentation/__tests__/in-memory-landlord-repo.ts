import type { LandlordAccountRecord, LandlordRepositoryPort } from '../../application/ports/auth-ports';

export class InMemoryLandlordRepo implements LandlordRepositoryPort {
  private readonly accounts = new Map<string, LandlordAccountRecord>();
  private seq = 1;

  async findByUsername(username: string): Promise<LandlordAccountRecord | null> {
    return this.accounts.get(username) ?? null;
  }

  async ensureSeedAccount(seed: {
    username: string;
    passwordHash: string;
    displayName: string;
  }): Promise<LandlordAccountRecord> {
    const existing = this.accounts.get(seed.username);
    if (existing) return existing;
    const record: LandlordAccountRecord = { id: this.seq++, ...seed };
    this.accounts.set(seed.username, record);
    return record;
  }
}
