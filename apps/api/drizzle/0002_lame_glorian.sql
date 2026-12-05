ALTER TABLE "invoices" ADD COLUMN "common_service_fee_vnd" bigint DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN "extra_fee_vnd" bigint DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN "extra_fee_note" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "rooms" ADD COLUMN "common_service_fee_vnd" bigint DEFAULT 300000 NOT NULL;--> statement-breakpoint
ALTER TABLE "rooms" ADD COLUMN "extra_fee_vnd" bigint DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "rooms" ADD COLUMN "extra_fee_note" text DEFAULT '' NOT NULL;