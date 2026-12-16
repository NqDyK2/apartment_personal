import { z } from 'zod';
import { NonNegativeVndSchema } from '../money';
import { PaymentStatusSchema } from './billing';
import { BillingMonthSchema } from './rooms';

export const RevenueYearSchema = z.coerce.number().int().min(2000).max(2100);

export const RevenueInvoiceRowSchema = z.object({
  invoiceId: z.number().int().positive(),
  roomId: z.number().int().positive(),
  roomCode: z.string(),
  roomName: z.string(),
  roomFloor: z.number().int().min(1),
  tenancyId: z.number().int().positive(),
  tenantName: z.string(),
  tenancyStatus: z.enum(['ACTIVE', 'ENDED']),
  billingMonth: BillingMonthSchema,
  invoiceType: z.enum(['INITIAL_MOVE_IN', 'MONTHLY_CYCLE']),
  roomRentVnd: NonNegativeVndSchema,
  commonServiceFeeVnd: NonNegativeVndSchema,
  extraFeeVnd: NonNegativeVndSchema,
  electricFeeVnd: NonNegativeVndSchema,
  waterFeeVnd: NonNegativeVndSchema,
  totalAmountVnd: NonNegativeVndSchema,
  paymentStatus: PaymentStatusSchema,
});
export type RevenueInvoiceRow = z.infer<typeof RevenueInvoiceRowSchema>;

export const RevenueBreakdownSchema = z.object({
  roomRentVnd: NonNegativeVndSchema,
  commonServiceFeeVnd: NonNegativeVndSchema,
  extraFeeVnd: NonNegativeVndSchema,
  electricFeeVnd: NonNegativeVndSchema,
  waterFeeVnd: NonNegativeVndSchema,
  totalExpectedVnd: NonNegativeVndSchema,
  totalCollectedVnd: NonNegativeVndSchema,
  totalUncollectedVnd: NonNegativeVndSchema,
  invoiceCount: z.number().int().min(0),
  paidCount: z.number().int().min(0),
  unpaidCount: z.number().int().min(0),
  collectionRatePct: z.number().int().min(0).max(100),
});
export type RevenueBreakdown = z.infer<typeof RevenueBreakdownSchema>;

export const MonthlyRevenueSummarySchema = RevenueBreakdownSchema.extend({
  month: z.number().int().min(1).max(12),
  billingMonth: BillingMonthSchema,
});
export type MonthlyRevenueSummary = z.infer<typeof MonthlyRevenueSummarySchema>;

export const AnnualRevenueAnalyticsResponseSchema = z.object({
  year: RevenueYearSchema,
  availableYears: z.array(RevenueYearSchema),
  summary: RevenueBreakdownSchema,
  months: z.array(MonthlyRevenueSummarySchema).length(12),
  invoices: z.array(RevenueInvoiceRowSchema),
});
export type AnnualRevenueAnalyticsResponse = z.infer<typeof AnnualRevenueAnalyticsResponseSchema>;
