CREATE TABLE "salary_points" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "salary_points_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"entry_id" integer NOT NULL,
	"amount_min" numeric NOT NULL,
	"amount_max" numeric,
	"currency" text NOT NULL,
	"unit" text NOT NULL,
	"gross" boolean,
	"role" text,
	"level" text,
	"years_experience" numeric,
	"year" integer
);
--> statement-breakpoint
ALTER TABLE "salary_points" ADD CONSTRAINT "salary_points_entry_id_entries_id_fk" FOREIGN KEY ("entry_id") REFERENCES "public"."entries"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "salary_points_entry_id_idx" ON "salary_points" USING btree ("entry_id");