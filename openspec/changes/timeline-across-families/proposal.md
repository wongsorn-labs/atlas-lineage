## Why

A Family says whose lineage it is. Today it is also the only place a person, a group or a "known through" period can be stored, so recording a coworker means putting them in somebody's lineage. A coworker who already is in another of the user's Families can only be reached by typing a person id that the app never shows, and once linked they appear in this Family's chart, list and map too.

The user asked for the timeline to work across Families, and ruled out storing coworkers in a Family even with no relationship set.

## What Changes

- **BREAKING** The timeline (groups and periods) belongs to a user instead of a Family. It looks the same whichever Family is open, and only that user sees it. Today every member of a Family shares it.
- The timeline can name anyone the user can already see: people of every Family they are a member of, plus their own contacts. Naming someone does not add them to a Family, and needs no link request.
- Each user gets a private contacts space ("คนรู้จัก" / "People I know") for people who belong to no Family in the app. It is not a Family: it has no chart, relationships or members, and is not in the Family switcher.
- A person who was put in a Family only to be on the timeline can be moved to the contacts space, keeping their details and periods.
- A contact can be moved into a Family: one the user can edit, or a new one named after the contact's surname.
- The top-bar search and the people view can also find contacts, marked as such.
- Existing groups and periods move to the owner of the Family they are in.

## Not Changing

- Family chart, hierarchy and map show only the open Family.
- Cross-tree person links stay as they are, for relationships between Families.
- Nobody gains access to a person they could not already see.

## Impact

- `packages/db`: `family_trees.kind`, `knowledge_groups.owner_id`, `knowledge_periods.owner_id`, a hand-applied migration, queries.
- `apps/api`: periods and groups endpoints stop taking `treeId`; new `GET /api/timeline/people` `POST /api/persons/:id/move-to-contacts` and `POST /api/persons/:id/move-to-family`; `/api/auth/me` returns `contactsTreeId`.
- `apps/web`: timeline, person picker, person card, search, adding a person, people view, landing-page sample data, both locale files.
