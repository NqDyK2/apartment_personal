ALTER TABLE "rooms" ADD COLUMN "floor" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "rooms" ADD COLUMN "utility_group_code" varchar(30);