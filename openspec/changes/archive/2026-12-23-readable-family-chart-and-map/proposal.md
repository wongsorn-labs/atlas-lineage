## Why

A UX review of 0.3.0 found that the family chart put people with no relatives in "Generation 1", ended lines at the middle of a couple's card so it was unclear whose parents were whose, and opened in the top-left corner. The map showed identical dots, so finding out who was where took a click on each.

## What Changes

- Chart: people with no relationship are in a strip below it. Lines end at the child, and lines of neighbouring families no longer run into each other. It opens fitted to the screen, with a button for the whole chart.
- Map: pins show faces, nicknames and birthplaces. People too close to label apart share a pin, which opens a list. A button frames everyone.
- With no default country chosen, the map opens on everyone instead of on the world. A chosen country still wins.

## Impact

- Web only: `FamilyChart`, `familyTreeLayout`, `MapView`, new `PersonPins`, `PersonPin` (replaces `PersonMarker`) and `lib/mapPins`, strings in both languages. The API is unchanged.
