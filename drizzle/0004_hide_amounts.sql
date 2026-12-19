ALTER TABLE "profiles" ADD COLUMN "hide_amounts" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "amount_pin_hash" text;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "pin_reset_until" timestamp with time zone;