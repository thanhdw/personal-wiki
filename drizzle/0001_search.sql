CREATE EXTENSION IF NOT EXISTS unaccent;
--> statement-breakpoint
CREATE EXTENSION IF NOT EXISTS pg_trgm;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.immutable_unaccent(text) RETURNS text
  LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$ SELECT public.unaccent('public.unaccent', $1) $$;
--> statement-breakpoint
ALTER TABLE raw.entries ADD COLUMN search_vector tsvector GENERATED ALWAYS AS
  (to_tsvector('simple', public.immutable_unaccent(lower(original_text)))) STORED;
--> statement-breakpoint
CREATE INDEX entries_search_idx ON raw.entries USING gin (search_vector);
--> statement-breakpoint
CREATE INDEX subjects_name_trgm ON dim.subjects USING gin (public.immutable_unaccent(lower(name)) gin_trgm_ops);
--> statement-breakpoint
CREATE INDEX subject_aliases_trgm ON dim.subject_aliases USING gin (public.immutable_unaccent(lower(alias)) gin_trgm_ops);
