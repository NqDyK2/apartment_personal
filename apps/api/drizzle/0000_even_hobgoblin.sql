CREATE TABLE "invoices" (
	"id" serial PRIMARY KEY NOT NULL,
	"room_id" integer NOT NULL,
	"tenancy_id" integer NOT NULL,
	"billing_month" varchar(7) NOT NULL,
	"invoice_type" varchar(30) NOT NULL,
	"room_rent_vnd" bigint NOT NULL,
	"prev_electric_index" integer DEFAULT 0 NOT NULL,
	"curr_electric_index" integer DEFAULT 0 NOT NULL,
	"electric_usage" integer DEFAULT 0 NOT NULL,
	"electric_unit_price_vnd" bigint DEFAULT 0 NOT NULL,
	"electric_fee_vnd" bigint DEFAULT 0 NOT NULL,
	"electric_photo_path" text,
	"prev_water_index" integer DEFAULT 0 NOT NULL,
	"curr_water_index" integer DEFAULT 0 NOT NULL,
	"water_usage" integer DEFAULT 0 NOT NULL,
	"water_unit_price_vnd" bigint DEFAULT 0 NOT NULL,
	"water_fee_vnd" bigint DEFAULT 0 NOT NULL,
	"water_photo_path" text,
	"total_amount_vnd" bigint NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "landlord_accounts" (
	"id" serial PRIMARY KEY NOT NULL,
	"username" varchar(64) NOT NULL,
	"password_hash" text NOT NULL,
	"display_name" varchar(120) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "landlord_accounts_username_unique" UNIQUE("username")
);
--> statement-breakpoint
CREATE TABLE "rooms" (
	"id" serial PRIMARY KEY NOT NULL,
	"code" varchar(30) NOT NULL,
	"name" varchar(100) NOT NULL,
	"base_rent_vnd" bigint NOT NULL,
	"electric_unit_price_vnd" bigint NOT NULL,
	"water_unit_price_vnd" bigint NOT NULL,
	"status" varchar(20) DEFAULT 'AVAILABLE' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "rooms_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "system_audit_events" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"event_type" varchar(100) NOT NULL,
	"actor_role" varchar(50) DEFAULT 'SYSTEM' NOT NULL,
	"amount_delta_vnd" bigint,
	"metadata" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tenancies" (
	"id" serial PRIMARY KEY NOT NULL,
	"room_id" integer NOT NULL,
	"tenant_name" varchar(120) NOT NULL,
	"tenant_phone" varchar(20) NOT NULL,
	"tenant_note" text DEFAULT '' NOT NULL,
	"initial_electric_index" integer DEFAULT 0 NOT NULL,
	"initial_water_index" integer DEFAULT 0 NOT NULL,
	"status" varchar(20) DEFAULT 'ACTIVE' NOT NULL,
	"start_date" timestamp with time zone DEFAULT now() NOT NULL,
	"ended_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_room_id_rooms_id_fk" FOREIGN KEY ("room_id") REFERENCES "public"."rooms"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_tenancy_id_tenancies_id_fk" FOREIGN KEY ("tenancy_id") REFERENCES "public"."tenancies"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tenancies" ADD CONSTRAINT "tenancies_room_id_rooms_id_fk" FOREIGN KEY ("room_id") REFERENCES "public"."rooms"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "tenancies_one_active_per_room_idx" ON "tenancies" USING btree ("room_id") WHERE "tenancies"."status" = 'ACTIVE';