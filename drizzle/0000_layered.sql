CREATE SCHEMA "curated";
--> statement-breakpoint
CREATE SCHEMA "dim";
--> statement-breakpoint
CREATE SCHEMA "raw";
--> statement-breakpoint
CREATE TABLE "curated"."article_entries" (
	"article_id" integer NOT NULL,
	"entry_id" integer NOT NULL,
	"position" integer NOT NULL,
	CONSTRAINT "article_entries_article_id_entry_id_pk" PRIMARY KEY("article_id","entry_id")
);
--> statement-breakpoint
CREATE TABLE "curated"."article_tags" (
	"article_id" integer NOT NULL,
	"tag_id" integer NOT NULL,
	CONSTRAINT "article_tags_article_id_tag_id_pk" PRIMARY KEY("article_id","tag_id")
);
--> statement-breakpoint
CREATE TABLE "curated"."articles" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "curated"."articles_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"subject_id" integer NOT NULL,
	"section" text NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"summary" text NOT NULL,
	"body_md" text NOT NULL,
	"period_from" integer,
	"period_to" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "articles_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "dim"."domains" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "dim"."domains_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"parent_id" integer,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "domains_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "raw"."entries" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "raw"."entries_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"subject_id" integer NOT NULL,
	"source_id" integer NOT NULL,
	"section" text NOT NULL,
	"kind" text NOT NULL,
	"original_text" text NOT NULL,
	"batch_label" text NOT NULL,
	"page_from" integer,
	"page_to" integer,
	"period_year" integer,
	"location" text,
	"content_hash" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "curated"."entry_reviews" (
	"entry_id" integer NOT NULL,
	"review_run_id" integer NOT NULL,
	"outcome" text NOT NULL,
	CONSTRAINT "entry_reviews_entry_id_review_run_id_pk" PRIMARY KEY("entry_id","review_run_id")
);
--> statement-breakpoint
CREATE TABLE "raw"."entry_tags" (
	"entry_id" integer NOT NULL,
	"tag_id" integer NOT NULL,
	CONSTRAINT "entry_tags_entry_id_tag_id_pk" PRIMARY KEY("entry_id","tag_id")
);
--> statement-breakpoint
CREATE TABLE "raw"."import_runs" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "raw"."import_runs_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"bundle_file" text NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"stats" jsonb
);
--> statement-breakpoint
CREATE TABLE "curated"."review_runs" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "curated"."review_runs_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"subject_id" integer NOT NULL,
	"article_file" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "curated"."salary_points" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "curated"."salary_points_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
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
CREATE TABLE "raw"."source_page_periods" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "raw"."source_page_periods_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"source_id" integer NOT NULL,
	"page_from" integer NOT NULL,
	"page_to" integer NOT NULL,
	"year" integer NOT NULL,
	"month" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "raw"."sources" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "raw"."sources_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"key" text NOT NULL,
	"kind" text NOT NULL,
	"title" text NOT NULL,
	"url" text,
	"raw_ref" text,
	"meta" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "sources_key_unique" UNIQUE("key")
);
--> statement-breakpoint
CREATE TABLE "dim"."subject_aliases" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "dim"."subject_aliases_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"subject_id" integer NOT NULL,
	"alias" text NOT NULL,
	"source" text DEFAULT 'import' NOT NULL,
	CONSTRAINT "subject_aliases_alias_unique" UNIQUE("alias")
);
--> statement-breakpoint
CREATE TABLE "dim"."subjects" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "dim"."subjects_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"domain_id" integer NOT NULL,
	"type" text NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"summary" text,
	"status" text DEFAULT 'known' NOT NULL,
	CONSTRAINT "subjects_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "dim"."tags" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "dim"."tags_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"name" text NOT NULL,
	CONSTRAINT "tags_name_unique" UNIQUE("name")
);
--> statement-breakpoint
ALTER TABLE "curated"."article_entries" ADD CONSTRAINT "article_entries_article_id_articles_id_fk" FOREIGN KEY ("article_id") REFERENCES "curated"."articles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "curated"."article_entries" ADD CONSTRAINT "article_entries_entry_id_entries_id_fk" FOREIGN KEY ("entry_id") REFERENCES "raw"."entries"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "curated"."article_tags" ADD CONSTRAINT "article_tags_article_id_articles_id_fk" FOREIGN KEY ("article_id") REFERENCES "curated"."articles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "curated"."article_tags" ADD CONSTRAINT "article_tags_tag_id_tags_id_fk" FOREIGN KEY ("tag_id") REFERENCES "dim"."tags"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "curated"."articles" ADD CONSTRAINT "articles_subject_id_subjects_id_fk" FOREIGN KEY ("subject_id") REFERENCES "dim"."subjects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "raw"."entries" ADD CONSTRAINT "entries_subject_id_subjects_id_fk" FOREIGN KEY ("subject_id") REFERENCES "dim"."subjects"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "raw"."entries" ADD CONSTRAINT "entries_source_id_sources_id_fk" FOREIGN KEY ("source_id") REFERENCES "raw"."sources"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "curated"."entry_reviews" ADD CONSTRAINT "entry_reviews_entry_id_entries_id_fk" FOREIGN KEY ("entry_id") REFERENCES "raw"."entries"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "curated"."entry_reviews" ADD CONSTRAINT "entry_reviews_review_run_id_review_runs_id_fk" FOREIGN KEY ("review_run_id") REFERENCES "curated"."review_runs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "raw"."entry_tags" ADD CONSTRAINT "entry_tags_entry_id_entries_id_fk" FOREIGN KEY ("entry_id") REFERENCES "raw"."entries"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "raw"."entry_tags" ADD CONSTRAINT "entry_tags_tag_id_tags_id_fk" FOREIGN KEY ("tag_id") REFERENCES "dim"."tags"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "curated"."review_runs" ADD CONSTRAINT "review_runs_subject_id_subjects_id_fk" FOREIGN KEY ("subject_id") REFERENCES "dim"."subjects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "curated"."salary_points" ADD CONSTRAINT "salary_points_entry_id_entries_id_fk" FOREIGN KEY ("entry_id") REFERENCES "raw"."entries"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "raw"."source_page_periods" ADD CONSTRAINT "source_page_periods_source_id_sources_id_fk" FOREIGN KEY ("source_id") REFERENCES "raw"."sources"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dim"."subject_aliases" ADD CONSTRAINT "subject_aliases_subject_id_subjects_id_fk" FOREIGN KEY ("subject_id") REFERENCES "dim"."subjects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dim"."subjects" ADD CONSTRAINT "subjects_domain_id_domains_id_fk" FOREIGN KEY ("domain_id") REFERENCES "dim"."domains"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "article_entries_entry_id_idx" ON "curated"."article_entries" USING btree ("entry_id");--> statement-breakpoint
CREATE INDEX "article_tags_tag_id_idx" ON "curated"."article_tags" USING btree ("tag_id");--> statement-breakpoint
CREATE INDEX "articles_subject_id_idx" ON "curated"."articles" USING btree ("subject_id");--> statement-breakpoint
CREATE UNIQUE INDEX "entries_content_hash_idx" ON "raw"."entries" USING btree ("content_hash");--> statement-breakpoint
CREATE INDEX "entries_subject_id_idx" ON "raw"."entries" USING btree ("subject_id");--> statement-breakpoint
CREATE INDEX "entries_source_id_idx" ON "raw"."entries" USING btree ("source_id");--> statement-breakpoint
CREATE INDEX "entry_reviews_review_run_id_idx" ON "curated"."entry_reviews" USING btree ("review_run_id");--> statement-breakpoint
CREATE INDEX "review_runs_subject_id_idx" ON "curated"."review_runs" USING btree ("subject_id");--> statement-breakpoint
CREATE INDEX "salary_points_entry_id_idx" ON "curated"."salary_points" USING btree ("entry_id");--> statement-breakpoint
CREATE INDEX "subject_aliases_subject_id_idx" ON "dim"."subject_aliases" USING btree ("subject_id");--> statement-breakpoint
CREATE INDEX "subjects_domain_id_idx" ON "dim"."subjects" USING btree ("domain_id");