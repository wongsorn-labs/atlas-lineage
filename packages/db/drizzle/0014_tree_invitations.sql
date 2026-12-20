-- Invitations by email for people who have no profile yet. Claimed into tree_members
-- the first time someone signs in with that verified email.
CREATE TABLE IF NOT EXISTS "tree_invitations" (
	"id" serial PRIMARY KEY NOT NULL,
	"tree_id" integer NOT NULL,
	"email" text NOT NULL,
	"role" "tree_role" DEFAULT 'viewer' NOT NULL,
	"invited_by" text,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "tree_invitations" ADD CONSTRAINT "tree_invitations_tree_id_family_trees_id_fk" FOREIGN KEY ("tree_id") REFERENCES "public"."family_trees"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "tree_invitations" ADD CONSTRAINT "tree_invitations_invited_by_profiles_id_fk" FOREIGN KEY ("invited_by") REFERENCES "public"."profiles"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "tree_invitations_tree_email_uidx" ON "tree_invitations" USING btree ("tree_id","email");
--> statement-breakpoint
-- Like every other public table: the API connects as the owner and bypasses RLS, and
-- Supabase's REST endpoint must not serve invited email addresses to the anon key.
ALTER TABLE "tree_invitations" ENABLE ROW LEVEL SECURITY;
