# Tasks

- [ ] DB: schema, migration with backfill and a repeatable backfill script, queries, tests
- [ ] DB: every "Families" query filters on `kind = 'family'`, including first sign-in
- [ ] API: periods and groups scoped to the signed-in user, `GET /api/timeline/people`, `contactsTreeId` in `/api/auth/me`
- [ ] API: contacts space refuses members, invitations, links, relationships, delete and primary
- [ ] API: move a person to contacts
- [ ] Web: timeline and picker across Families, "add someone new" to contacts, person card, search, people view
- [ ] Web: landing-page sample data for the new queries
- [ ] i18n: every new string in both `en.json` and `th.json`
- [ ] E2E: a coworker with no Family, and one from a second Family, on one timeline; neither in the first Family's chart
- [ ] Before/after screenshots
- [ ] Production: count shared timelines, apply the migration, deploy, run the backfill again
