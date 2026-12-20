## Why

The project's goal is to search for and see the people you know. Two gaps get in the way:

- Search matches only nickname, full name and birth place. Most of what a user remembers about someone lives in custom-field values ("works at Siam Bank") and in the groups they were known through ("University friends"), and none of that is searchable. A search for "siam" or "university" finds nobody.
- There is no way to see everyone at once. Search shows matches only while typing, the hierarchy centres on one person, and the timeline only shows people who have a period. A user who cannot remember a nickname has nowhere to browse.

## What Changes

- **Wider search.** The top-bar search also matches custom-field values the caller can see and the names of the groups a person is known through. Each match shows, under the nickname, what matched when it was not the nickname itself (for example "Work: Siam Bank" or "University friends").
- **People view.** A fifth view, "People", lists everyone in the group sorted by nickname, with photo, full name and the groups they are known through. A filter box narrows it with the same matching rules as search, and a group picker narrows it to one group or to people with no group. Choosing a row opens the person card.
- **Compact view switcher on phones.** With five views, the switcher shows icons only below the `sm` breakpoint; each button keeps its label as its accessible name.
- The previous rule that the app "SHALL NOT show a permanent list of all people" is replaced: the list is a view the user opens, not a sidebar, so the views still get the full screen.

No API, database or shared-package change: persons, field definitions, periods and groups are already loaded by the web app, and restricted field values are already removed from `GET /api/persons` for viewers, so search cannot reveal them.

## Impact

- Web: new `lib/personSearch.ts` (pure, unit-tested), `PeopleView.tsx`, changes to `TopBar.tsx` and `App.tsx`, new strings in `en.json` and `th.json`.
- The e2e helper `selectPerson` finds a search result by its nickname; result buttons keep the nickname as their accessible name, and the match reason is their description.
