import { DomainError } from '../errors/domain-error';

/**
 * Normalizes tenant phone numbers used as room login passwords:
 * - Trims whitespace, dots, and hyphens
 * - Converts leading +84 to 0
 * - Enforces 9 to 11 digits
 */
export function normalizeTenantPhone(rawPhone: string): string {
  const trimmed = rawPhone.trim().replace(/[\s.-]+/g, '');
  const normalized = trimmed.startsWith('+84') ? `0${trimmed.slice(3)}` : trimmed;

  if (!/^\d{9,11}$/.test(normalized)) {
    throw new DomainError(
      'INVALID_TENANT_PHONE',
      'Số điện thoại không hợp lệ (cần từ 9 đến 11 chữ số).'
    );
  }

  return normalized;
}
