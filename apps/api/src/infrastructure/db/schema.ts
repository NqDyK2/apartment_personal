import { sql } from 'drizzle-orm';
import {
  bigint,
  bigserial,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from 'drizzle-orm/pg-core';

export const systemAuditEvents = pgTable('system_audit_events', {
  id: bigserial('id', { mode: 'number' }).primaryKey(),
  eventType: varchar('event_type', { length: 100 }).notNull(),
  actorRole: varchar('actor_role', { length: 50 }).notNull().default('SYSTEM'),
  amountDeltaVnd: bigint('amount_delta_vnd', { mode: 'number' }),
  metadata: jsonb('metadata').$type<Record<string, unknown>>(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const landlordAccounts = pgTable('landlord_accounts', {
  id: serial('id').primaryKey(),
  username: varchar('username', { length: 64 }).notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  displayName: varchar('display_name', { length: 120 }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const rooms = pgTable('rooms', {
  id: serial('id').primaryKey(),
  code: varchar('code', { length: 30 }).notNull().unique(),
  name: varchar('name', { length: 100 }).notNull(),
  floor: integer('floor').notNull().default(1),
  utilityGroupCode: varchar('utility_group_code', { length: 30 }),
  baseRentVnd: bigint('base_rent_vnd', { mode: 'number' }).notNull(),
  electricUnitPriceVnd: bigint('electric_unit_price_vnd', { mode: 'number' }).notNull(),
  waterUnitPriceVnd: bigint('water_unit_price_vnd', { mode: 'number' }).notNull(),
  commonServiceFeeVnd: bigint('common_service_fee_vnd', { mode: 'number' }).notNull().default(300000),
  extraFeeVnd: bigint('extra_fee_vnd', { mode: 'number' }).notNull().default(0),
  extraFeeNote: text('extra_fee_note').notNull().default(''),
  status: varchar('status', { length: 20 }).notNull().default('AVAILABLE'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const tenancies = pgTable(
  'tenancies',
  {
    id: serial('id').primaryKey(),
    roomId: integer('room_id')
      .notNull()
      .references(() => rooms.id, { onDelete: 'restrict' }),
    tenantName: varchar('tenant_name', { length: 120 }).notNull(),
    tenantPhone: varchar('tenant_phone', { length: 20 }).notNull(),
    tenantNote: text('tenant_note').notNull().default(''),
    initialElectricIndex: integer('initial_electric_index').notNull().default(0),
    initialWaterIndex: integer('initial_water_index').notNull().default(0),
    status: varchar('status', { length: 20 }).notNull().default('ACTIVE'),
    startDate: timestamp('start_date', { withTimezone: true }).defaultNow().notNull(),
    endedAt: timestamp('ended_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('tenancies_one_active_per_room_idx')
      .on(table.roomId)
      .where(sql`${table.status} = 'ACTIVE'`),
  ]
);

export const tenancyCoTenants = pgTable(
  'tenancy_co_tenants',
  {
    id: serial('id').primaryKey(),
    tenancyId: integer('tenancy_id')
      .notNull()
      .references(() => tenancies.id, { onDelete: 'cascade' }),
    fullName: varchar('full_name', { length: 120 }).notNull(),
    phone: varchar('phone', { length: 20 }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('tenancy_co_tenants_unique_phone_idx').on(table.tenancyId, table.phone),
  ]
);

export const invoices = pgTable('invoices', {
  id: serial('id').primaryKey(),
  roomId: integer('room_id')
    .notNull()
    .references(() => rooms.id, { onDelete: 'restrict' }),
  tenancyId: integer('tenancy_id')
    .notNull()
    .references(() => tenancies.id, { onDelete: 'restrict' }),
  billingMonth: varchar('billing_month', { length: 7 }).notNull(),
  invoiceType: varchar('invoice_type', { length: 30 }).notNull(),
  roomRentVnd: bigint('room_rent_vnd', { mode: 'number' }).notNull(),
  commonServiceFeeVnd: bigint('common_service_fee_vnd', { mode: 'number' }).notNull().default(0),
  extraFeeVnd: bigint('extra_fee_vnd', { mode: 'number' }).notNull().default(0),
  extraFeeNote: text('extra_fee_note').notNull().default(''),
  prevElectricIndex: integer('prev_electric_index').notNull().default(0),
  currElectricIndex: integer('curr_electric_index').notNull().default(0),
  electricUsage: integer('electric_usage').notNull().default(0),
  electricUnitPriceVnd: bigint('electric_unit_price_vnd', { mode: 'number' }).notNull().default(0),
  electricFeeVnd: bigint('electric_fee_vnd', { mode: 'number' }).notNull().default(0),
  electricPhotoPath: text('electric_photo_path'),
  prevWaterIndex: integer('prev_water_index').notNull().default(0),
  currWaterIndex: integer('curr_water_index').notNull().default(0),
  waterUsage: integer('water_usage').notNull().default(0),
  waterUnitPriceVnd: bigint('water_unit_price_vnd', { mode: 'number' }).notNull().default(0),
  waterFeeVnd: bigint('water_fee_vnd', { mode: 'number' }).notNull().default(0),
  waterPhotoPath: text('water_photo_path'),
  totalAmountVnd: bigint('total_amount_vnd', { mode: 'number' }).notNull(),
  paymentStatus: varchar('payment_status', { length: 20 }).notNull().default('UNPAID'),
  paidAt: timestamp('paid_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});
