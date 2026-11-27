CREATE INDEX "entries_subject_id_idx" ON "entries" USING btree ("subject_id");--> statement-breakpoint
CREATE INDEX "entries_source_id_idx" ON "entries" USING btree ("source_id");--> statement-breakpoint
CREATE INDEX "subject_aliases_subject_id_idx" ON "subject_aliases" USING btree ("subject_id");--> statement-breakpoint
CREATE INDEX "subjects_domain_id_idx" ON "subjects" USING btree ("domain_id");