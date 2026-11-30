-- Every other table in public has row level security on (the API connects as the table
-- owner and bypasses it), so these three must too: without it, Supabase's REST endpoint
-- would serve them to anyone holding the anon key. Enabling it twice is harmless.
ALTER TABLE "field_definitions" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "knowledge_periods" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "knowledge_groups" ENABLE ROW LEVEL SECURITY;
