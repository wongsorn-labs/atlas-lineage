# Tasks

- [x] DB: schema, migration with backfill and a backfill that can run twice, queries, tests
- [x] DB: every "Families" query filters on `kind = 'family'`, including first sign-in
- [x] API: periods and groups scoped to the signed-in user, `GET /api/timeline/people`, `contactsTreeId` in `/api/auth/me`
- [x] API: contacts space refuses members, invitations, links, relationships, delete and primary
- [x] API: move a person to contacts, and a contact to a Family
- [x] Web: timeline and picker across Families, "add someone new" to contacts, person card, search, people view
- [x] Web: landing-page sample data for the new queries
- [x] i18n: every new string in both `en.json` and `th.json`
- [x] E2E: a coworker with no Family, and one from a second Family, on one timeline; neither in the first Family's chart
- [x] Before/after screenshots
- [ ] Production: count shared timelines, apply the migration, deploy, run the migration file again
