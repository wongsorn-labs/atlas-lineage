CREATE TABLE IF NOT EXISTS "knowledge_groups" (
	"id" serial PRIMARY KEY NOT NULL,
	"tree_id" integer NOT NULL,
	"name" text NOT NULL,
	"key" text NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "knowledge_groups" ADD CONSTRAINT "knowledge_groups_tree_id_family_trees_id_fk" FOREIGN KEY ("tree_id") REFERENCES "public"."family_trees"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "knowledge_groups_tree_key_uidx" ON "knowledge_groups" USING btree ("tree_id","key");
--> statement-breakpoint
-- Backfill: one group per tree and normalized name, from the existing period rows.
INSERT INTO "knowledge_groups" ("tree_id", "name", "key", "sort_order")
SELECT "tree_id",
       min(regexp_replace(btrim("group_name"), '\s+', ' ', 'g')),
       lower(regexp_replace(btrim("group_name"), '\s+', ' ', 'g')),
       0
FROM "knowledge_periods"
GROUP BY "tree_id", lower(regexp_replace(btrim("group_name"), '\s+', ' ', 'g'));
--> statement-breakpoint
ALTER TABLE "knowledge_periods" ADD COLUMN IF NOT EXISTS "group_id" integer;
--> statement-breakpoint
UPDATE "knowledge_periods" AS p
SET "group_id" = g."id"
FROM "knowledge_groups" AS g
WHERE g."tree_id" = p."tree_id"
  AND g."key" = lower(regexp_replace(btrim(p."group_name"), '\s+', ' ', 'g'));
--> statement-breakpoint
ALTER TABLE "knowledge_periods" ALTER COLUMN "group_id" SET NOT NULL;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "knowledge_periods" ADD CONSTRAINT "knowledge_periods_group_id_knowledge_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."knowledge_groups"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
ALTER TABLE "knowledge_periods" DROP COLUMN IF EXISTS "group_name";
