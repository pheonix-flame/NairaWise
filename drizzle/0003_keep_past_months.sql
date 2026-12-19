CREATE TABLE "salary_history" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"from_month" text NOT NULL,
	"salary_kobo" bigint NOT NULL
);
--> statement-breakpoint
ALTER TABLE "fixed_costs" ADD COLUMN "from_month" text;--> statement-breakpoint
ALTER TABLE "fixed_costs" ADD COLUMN "to_month" text;--> statement-breakpoint
ALTER TABLE "salary_history" ADD CONSTRAINT "salary_history_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "salary_history_month" ON "salary_history" USING btree ("user_id","from_month");