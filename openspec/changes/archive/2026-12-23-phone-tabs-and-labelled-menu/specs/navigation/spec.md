## MODIFIED Requirements

### Requirement: Single Top Bar And Four Views
The system SHALL use one top bar on every screen size, with no sidebar, and SHALL offer five views of the same people: hierarchy (the default), family chart, map, timeline and people.

#### Scenario: Top bar contents
- **WHEN** a signed-in user opens the app
- **THEN** the top bar shows the group switcher, a person search and a user menu, and one button adds a person: a labelled one in the bar on phones, a floating one otherwise

#### Scenario: User menu
- **WHEN** the user opens the menu
- **THEN** every action is a row with an icon and a name, in three sections: the open group (members, custom fields, linking a person and editing the group, each only for those allowed), all groups (create, link requests, trash) and the account (settings, sign-out)

#### Scenario: View switcher on phones
- **WHEN** the screen is narrower than the `sm` breakpoint
- **THEN** the views are labelled tabs along the bottom edge, and no view or card is covered by them

### Requirement: Person Card In A Side Panel
The system SHALL open a person's card in a side panel (a bottom sheet on phones) whenever a person is chosen in any view, in the search, or from a relationship row, and SHALL lead the card with the nickname.

#### Scenario: Card contents
- **WHEN** a person is selected
- **THEN** the card shows the photo or initials, the nickname with the full name beneath, and only the sections that have data: basics, custom-field values, the groups the person is known through with their years, and relationships with a link to each relative

#### Scenario: Actions stay visible
- **WHEN** the card is taller than the space it has and its details are scrolled
- **THEN** the name, the close button, Edit and Add relationship stay pinned at the top

#### Scenario: Deleting is out of the way
- **WHEN** an editor wants to delete the person or remove a relationship
- **THEN** both are in the card's "more" menu, and the remove buttons beside relationships show only after choosing to remove one

#### Scenario: Adding a group from the card
- **WHEN** an editor adds a group and years from the card
- **THEN** the period is saved for that person without opening the timeline

#### Scenario: Destructive actions are confirmed
- **WHEN** the user deletes a person or removes a relationship
- **THEN** a confirmation dialog is shown before anything is removed
