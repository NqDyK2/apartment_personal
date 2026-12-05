ALTER TABLE "invoices" ADD COLUMN "payment_status" varchar(20) DEFAULT 'UNPAID' NOT NULL;--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN "paid_at" timestamp with time zone;