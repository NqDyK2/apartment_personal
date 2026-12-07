import { and, asc, eq, inArray } from 'drizzle-orm';
import type { CoTenantDto } from '@motel/shared';
import { ApplicationError } from '../../application/errors/application-error';
import { getDb } from './client';
import { tenancies, tenancyCoTenants } from './schema';

export function mapCoTenant(row: typeof tenancyCoTenants.$inferSelect): CoTenantDto {
  return {
    id: row.id,
    tenancyId: row.tenancyId,
    fullName: row.fullName,
    phone: row.phone,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function fetchCoTenantsMap(tenancyIds: number[]): Promise<Map<number, CoTenantDto[]>> {
  const result = new Map<number, CoTenantDto[]>();
  if (tenancyIds.length === 0) return result;

  const db = getDb();
  const rows = await db
    .select()
    .from(tenancyCoTenants)
    .where(inArray(tenancyCoTenants.tenancyId, tenancyIds))
    .orderBy(asc(tenancyCoTenants.id));

  for (const row of rows) {
    const list = result.get(row.tenancyId) ?? [];
    list.push(mapCoTenant(row));
    result.set(row.tenancyId, list);
  }
  return result;
}

export async function insertCoTenant(
  tenancyId: number,
  input: { fullName: string; normalizedPhone: string }
): Promise<CoTenantDto> {
  const db = getDb();
  const [tenancyRow] = await db
    .select()
    .from(tenancies)
    .where(and(eq(tenancies.id, tenancyId), eq(tenancies.status, 'ACTIVE')))
    .limit(1);

  if (!tenancyRow) {
    throw new ApplicationError('TENANCY_NOT_ACTIVE', 'Đợt thuê này không còn hoạt động.', 400);
  }
  if (tenancyRow.tenantPhone === input.normalizedPhone) {
    throw new ApplicationError(
      'CO_TENANT_PHONE_EXISTS',
      'Số điện thoại này đã là SĐT của người thuê chính trong phòng.',
      409
    );
  }

  try {
    const [inserted] = await db
      .insert(tenancyCoTenants)
      .values({
        tenancyId,
        fullName: input.fullName,
        phone: input.normalizedPhone,
      })
      .returning();
    if (!inserted) throw new Error('Failed to insert co-tenant');
    return mapCoTenant(inserted);
  } catch (err) {
    if (err instanceof Error && err.message.toLowerCase().includes('unique')) {
      throw new ApplicationError(
        'CO_TENANT_PHONE_EXISTS',
        'Số điện thoại người ở cùng này đã tồn tại trong phòng.',
        409
      );
    }
    throw err;
  }
}

export async function deleteCoTenant(tenancyId: number, coTenantId: number): Promise<boolean> {
  const db = getDb();
  const deleted = await db
    .delete(tenancyCoTenants)
    .where(and(eq(tenancyCoTenants.id, coTenantId), eq(tenancyCoTenants.tenancyId, tenancyId)))
    .returning({ id: tenancyCoTenants.id });
  return deleted.length > 0;
}
