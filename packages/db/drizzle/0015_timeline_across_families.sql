-- One timeline per user, and a private contacts space for people who belong to no Family.
-- The version deployed before this change keeps working on this schema: it still writes
-- tree_id and ignores the new columns. Every statement can run twice: run the whole file
-- once more after the deploy, to pick up what the old version wrote in between.
DO $$ BEGIN
 CREATE TYPE "public"."tree_kind" AS ENUM('family', 'contacts');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
ALTER TABLE "family_trees" ADD COLUMN IF NOT EXISTS "kind" "tree_kind" DEFAULT 'family' NOT NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "family_trees_contacts_owner_uidx" ON "family_trees" USING btree ("owner_id") WHERE "kind" = 'contacts';
--> statement-breakpoint
ALTER TABLE "knowledge_groups" ADD COLUMN IF NOT EXISTS "owner_id" text;
--> statement-breakpoint
ALTER TABLE "knowledge_periods" ADD COLUMN IF NOT EXISTS "owner_id" text;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "knowledge_groups" ADD CONSTRAINT "knowledge_groups_owner_id_profiles_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "knowledge_periods" ADD CONSTRAINT "knowledge_periods_owner_id_profiles_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
ALTER TABLE "knowledge_groups" ALTER COLUMN "tree_id" DROP NOT NULL;
--> statement-breakpoint
ALTER TABLE "knowledge_periods" ALTER COLUMN "tree_id" DROP NOT NULL;
--> statement-breakpoint
-- Purging a Family used to delete its groups and periods. A group can now hold people of
-- other Families, so only the reference goes; periods still go with their person.
ALTER TABLE "knowledge_groups" DROP CONSTRAINT IF EXISTS "knowledge_groups_tree_id_family_trees_id_fk";
--> statement-breakpoint
ALTER TABLE "knowledge_groups" ADD CONSTRAINT "knowledge_groups_tree_id_family_trees_id_fk" FOREIGN KEY ("tree_id") REFERENCES "public"."family_trees"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "knowledge_periods" DROP CONSTRAINT IF EXISTS "knowledge_periods_tree_id_family_trees_id_fk";
--> statement-breakpoint
ALTER TABLE "knowledge_periods" ADD CONSTRAINT "knowledge_periods_tree_id_family_trees_id_fk" FOREIGN KEY ("tree_id") REFERENCES "public"."family_trees"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "knowledge_groups_owner_key_uidx" ON "knowledge_groups" USING btree ("owner_id","key");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "knowledge_periods_owner_idx" ON "knowledge_periods" USING btree ("owner_id");
--> statement-breakpoint
-- Each period goes to its Family's creator, or to the longest-standing owner when there is
-- no creator. Rows of a Family with neither keep a null owner and stay out of sight.
UPDATE "knowledge_periods" p SET "owner_id" = o."owner_id"
FROM (
  SELECT t."id" AS "tree_id", coalesce(t."owner_id", (
    SELECT m."user_id" FROM "tree_members" m
    WHERE m."tree_id" = t."id" AND m."role" = 'owner' ORDER BY m."created_at", m."id" LIMIT 1
  )) AS "owner_id" FROM "family_trees" t
) o
WHERE p."owner_id" IS NULL AND p."tree_id" = o."tree_id" AND o."owner_id" IS NOT NULL;
--> statement-breakpoint
-- One group per owner and name: the lowest id, unless the owner already has that group.
UPDATE "knowledge_groups" g SET "owner_id" = c."owner_id"
FROM (
  SELECT DISTINCT ON (o."owner_id", g2."key") g2."id", o."owner_id"
  FROM "knowledge_groups" g2
  JOIN (
    SELECT t."id" AS "tree_id", coalesce(t."owner_id", (
      SELECT m."user_id" FROM "tree_members" m
      WHERE m."tree_id" = t."id" AND m."role" = 'owner' ORDER BY m."created_at", m."id" LIMIT 1
    )) AS "owner_id" FROM "family_trees" t
  ) o ON o."tree_id" = g2."tree_id"
  WHERE g2."owner_id" IS NULL AND o."owner_id" IS NOT NULL
    AND NOT EXISTS (
      SELECT 1 FROM "knowledge_groups" taken WHERE taken."owner_id" = o."owner_id" AND taken."key" = g2."key"
    )
  ORDER BY o."owner_id", g2."key", g2."id"
) c
WHERE g."id" = c."id";
--> statement-breakpoint
-- The owner's other groups of the same name: move their periods to the one that was kept.
UPDATE "knowledge_periods" p SET "group_id" = kept."id"
FROM "knowledge_groups" g, "knowledge_groups" kept
WHERE p."group_id" = g."id" AND g."owner_id" IS NULL
  AND kept."owner_id" = p."owner_id" AND kept."key" = g."key";
--> statement-breakpoint
-- Then drop those, now empty. A group that still has a period is never deleted here.
DELETE FROM "knowledge_groups" g
USING "family_trees" t, "knowledge_groups" kept
WHERE g."owner_id" IS NULL AND g."tree_id" = t."id" AND kept."key" = g."key"
  AND kept."owner_id" = coalesce(t."owner_id", (
    SELECT m."user_id" FROM "tree_members" m
    WHERE m."tree_id" = t."id" AND m."role" = 'owner' ORDER BY m."created_at", m."id" LIMIT 1
  ))
  AND NOT EXISTS (SELECT 1 FROM "knowledge_periods" p WHERE p."group_id" = g."id");
