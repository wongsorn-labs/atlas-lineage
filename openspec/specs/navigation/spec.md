# navigation Specification

## Purpose
Define how people are found and shown: one top bar, five views including a people list, search that lists matches only while typing and covers custom fields and groups, a person card in a side panel, and small cropped photos.

## Requirements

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

### Requirement: Search Shows Matches Only While Typing
The system SHALL find people by nickname, full name, birth place, the custom-field values the user can see, and the names of the groups a person is known through, and SHALL show matches only while the user types.

#### Scenario: Typing a query
- **WHEN** the user types in the search field
- **THEN** at most eight matches appear, and choosing one opens that person's card

#### Scenario: Match on a field value or group
- **WHEN** a person matches on something other than their nickname, such as a custom-field value or a group name
- **THEN** the result shows what matched beneath the nickname, for example "Work: Siam Bank"

#### Scenario: No match
- **WHEN** nothing matches
- **THEN** a "no people found" message is shown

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

### Requirement: The Page Stays Still Behind A Dialog
The system SHALL keep the page behind an open dialog from moving when the user drags a finger on the dimmed area or on the dialog, including on iOS Safari, and SHALL keep scrolling inside the dialog working.

#### Scenario: Dragging outside the dialog
- **WHEN** a dialog is open on a phone and the user drags a finger on the dimmed area around it
- **THEN** the page behind does not move

#### Scenario: Scrolling a tall dialog past its end
- **WHEN** the user scrolls a dialog that is taller than the screen until it reaches its end and keeps dragging
- **THEN** the dialog stops there and the page behind does not move

#### Scenario: Tapping a field on a phone
- **WHEN** the user taps a text field or a native select on a phone-sized screen
- **THEN** its text is at least 16px, so iOS Safari does not zoom the page in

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

### Requirement: People View
The system SHALL offer a people view that lists everyone in the group, sorted by nickname, and SHALL let the user narrow the list by text and by group.

#### Scenario: Browsing everyone
- **WHEN** the user opens the people view
- **THEN** every person is listed with their photo or initials, nickname, full name and the groups they are known through, with a count of people shown, and choosing a row opens that person's card

#### Scenario: Filtering by text
- **WHEN** the user types in the view's filter box
- **THEN** only people who match under the search rules remain, each showing what matched when it was not the nickname

#### Scenario: Filtering by group
- **WHEN** the user picks a group, or "no group"
- **THEN** only people known through that group, or known through no group, remain

#### Scenario: Nothing to show
- **WHEN** the group has no people, or no one matches the filters
- **THEN** a message says so instead of an empty list

### Requirement: Search By Job Title And Contact Details
Search SHALL also match job titles and contact channels, and SHALL say which one matched.

#### Scenario: Phone number written another way
- **WHEN** the user types `0812345678` and a person's phone is stored as `081-234-5678` or `+66 81 234 5678`
- **THEN** that person is found
