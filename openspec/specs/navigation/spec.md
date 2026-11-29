# navigation Specification

## Purpose
Define how people are found and shown: one top bar, four views, search that lists matches only while typing, a person card in a side panel, and small cropped photos.
## Requirements

### Requirement: Single Top Bar And Four Views
The system SHALL use one top bar on every screen size, with no sidebar, and SHALL offer four views of the same people: hierarchy (the default), family chart, map and timeline.

#### Scenario: Top bar contents
- **WHEN** a signed-in user opens the app
- **THEN** the top bar shows the group switcher, a person search and a user menu, and a floating button adds a person

#### Scenario: User menu
- **WHEN** the user opens the menu
- **THEN** it holds group management, the group's custom fields (owners only), link requests, settings and sign-out

### Requirement: Search Shows Matches Only While Typing
The system SHALL find people by nickname, full name or birth place, and SHALL NOT show a permanent list of all people.

#### Scenario: Typing a query
- **WHEN** the user types in the search field
- **THEN** at most eight matches appear, and choosing one opens that person's card

#### Scenario: No match
- **WHEN** nothing matches
- **THEN** a "no people found" message is shown

### Requirement: Person Card In A Side Panel
The system SHALL open a person's card in a side panel (a bottom sheet on phones) whenever a person is chosen in any view, in the search, or from a relationship row, and SHALL lead the card with the nickname.

#### Scenario: Card contents
- **WHEN** a person is selected
- **THEN** the card shows the photo or initials, the nickname with the full name beneath, and only the sections that have data: basics, custom-field values, the groups the person is known through with their years, and relationships with a link to each relative

#### Scenario: Actions stay visible
- **WHEN** the card is taller than the screen
- **THEN** its Edit, Add relationship and Delete actions stay pinned at the bottom

#### Scenario: Destructive actions are confirmed
- **WHEN** the user deletes a person or removes a relationship
- **THEN** a confirmation dialog is shown before anything is removed

### Requirement: Hierarchy View
The system SHALL show the relatives of a chosen person grouped by generation, oldest first, with each person's photo, name and relationship label.

#### Scenario: Centre person
- **WHEN** the hierarchy view is shown
- **THEN** the centre person is outlined, and choosing another person re-centres the view on them and opens their card

### Requirement: Photos Are Cropped And Small
The system SHALL let a user pick an image, crop it to a square with drag and zoom, and save it as a JPEG no larger than 150 by 150 pixels.

#### Scenario: Photo saved
- **WHEN** the user confirms a crop
- **THEN** the stored photo is at most 150 by 150 pixels and the avatar shows it wherever the person is shown, falling back to initials when there is none
