-- A timeline group can be a subgroup of another. The version deployed before this change ignores the column.
ALTER TABLE "knowledge_groups" ADD COLUMN IF NOT EXISTS "parent_id" integer;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "knowledge_groups" ADD CONSTRAINT "knowledge_groups_parent_id_knowledge_groups_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."knowledge_groups"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
