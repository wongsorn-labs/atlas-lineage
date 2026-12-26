## MODIFIED Requirements

### Requirement: Single Top Bar And Four Views
The system SHALL use one top bar on every screen size, with no sidebar, and SHALL offer five views of the same people: hierarchy (the default), family chart, map, timeline and people.

#### Scenario: Top bar contents
- **WHEN** a signed-in user opens the app
- **THEN** the top bar shows the group switcher, a person search, a birthdays button and a user menu, and one button adds a person: a labelled one in the bar on phones, a floating one otherwise

#### Scenario: User menu
- **WHEN** the user opens the menu
- **THEN** every action is a row with an icon and a name, in three sections: the open group (members, custom fields, linking a person and editing the group, each only for those allowed), all groups (create, link requests, trash) and the account (settings, sign-out)

#### Scenario: View switcher on phones
- **WHEN** the screen is narrower than the `sm` breakpoint
- **THEN** the views are labelled tabs along the bottom edge, and no view or card is covered by them
