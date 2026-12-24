## Why

A UX review of 0.3.0 found that on phones the five views were unnamed icons at the top of the screen, that the user menu was a grid of icons whose meaning had to be guessed, and that the person card put "Delete" beside "Edit" while each relationship carried its own remove button.

## What Changes

- Phones get labelled tabs along the bottom. Adding a person moves into the top bar there. Wider screens keep the pill, in the same order. "Hierarchy" is now called "Relatives" ("ญาติ").
- The user menu lists named rows in three sections. The group is still switched from the top bar, so the menu no longer repeats that control.
- The card keeps the name, close, Edit and Add relationship at the top. Deleting moves into a "more" menu. A group and years can be added from the card.

## Impact

- Web only: `ViewSwitcher`, `TopBar`, `TreeMenu` (was `TreeSwitcher`), `PersonCard`, `PersonPanel`, `AddPeriodDialog` (from `TimelineView`), new `ui/dropdown-menu` and `ui/menu-row`, strings in both languages. The API is unchanged.
- E2E helpers open the card menu only when there is one, so the production suite passes before and after the release.
