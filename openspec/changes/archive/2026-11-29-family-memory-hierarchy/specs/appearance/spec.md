## MODIFIED Requirements

### Requirement: Light/Dark Theme Toggle
The system SHALL let the user switch between a light and dark visual theme, SHALL default to the OS `prefers-color-scheme` when no explicit choice has been made, and SHALL persist an explicit choice across sessions.

#### Scenario: First visit follows OS preference
- **WHEN** a user opens the app with no theme previously chosen
- **THEN** the app renders in dark mode if the OS reports `prefers-color-scheme: dark`, and in light mode otherwise

#### Scenario: User toggles theme
- **WHEN** a user chooses a theme in the Settings dialog (user menu → Settings)
- **THEN** the app switches between light and dark immediately, the choice is saved to `localStorage`, and the map's tiles switch between the light OpenStreetMap rendering and an inverted dark rendering to match

#### Scenario: Returning with an explicit choice
- **WHEN** a user who previously toggled the theme reopens the app, regardless of the current OS preference
- **THEN** the app renders in their last explicitly chosen theme, not the OS default

#### Scenario: No flash of the wrong theme
- **WHEN** the app's HTML is first parsed, before React hydrates
- **THEN** a pre-hydration script in `index.html` reads the persisted theme and sets `data-theme` on `<html>` synchronously, so the initial paint already matches the chosen theme
