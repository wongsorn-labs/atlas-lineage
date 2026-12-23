## Why

A UX review of 0.3.0 found two places where the app gets in the way of its main job:

- The person form is taller than the screen and does not scroll. With three custom fields the save button is off screen at 1280x720, 1440x900, 390x844 and 375x667, and on the smaller ones the required nickname is under the top bar.
- The relationship form does not say who is whose parent. Opening Ball's card and choosing "Parent" and "Nueng" saved Ball as Nueng's parent.

## What Changes

- The person form shows the photo, nickname and "how do you know them?" first, folds the rest into sections, and keeps its buttons on screen. Every dialog is limited to the screen height.
- Naming a Thai province as the birthplace pins it on the map from a list in the app. Coordinates can still be typed.
- The relationship form picks a person by face and nickname, asks what they are to the person on the card, and shows a sentence before saving. The API and stored direction are unchanged. Relationships saved the wrong way round before this change are not corrected.
- Emptied fields are now sent as null, so clearing a value works.
- Initials follow the nickname everywhere, the family chart no longer draws initials over photos, open dialogs cover the top bar, and form text is translated.

## Impact

- Web only: `PersonForm`, `RelationshipForm`, `PersonCard`, `TopBar`, `ui/dialog`, new `lib/thaiProvinces.ts`, strings in both languages.
