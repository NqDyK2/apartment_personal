import { describe, expect, it } from 'vitest';
import { DomainError } from '../errors/domain-error';
import { normalizeTenantPhone } from '../services/phone-normalizer';

describe('domain/phone-normalizer (FEAT-001 Rule 1)', () => {
  it('strips spaces, dots, and dashes from Vietnamese phone numbers', () => {
    expect(normalizeTenantPhone('0912 345 678')).toBe('0912345678');
    expect(normalizeTenantPhone('0988-777.666')).toBe('0988777666');
    expect(normalizeTenantPhone('  0901234567  ')).toBe('0901234567');
  });

  it('normalizes +84 prefix to leading 0', () => {
    expect(normalizeTenantPhone('+84 912 345 678')).toBe('0912345678');
  });

  it('rejects non-numeric or invalid-length phone numbers', () => {
    expect(() => normalizeTenantPhone('12345')).toThrow(DomainError);
    expect(() => normalizeTenantPhone('0912abc678')).toThrow(DomainError);
    expect(() => normalizeTenantPhone('09123456789012')).toThrow(DomainError);
  });
});
