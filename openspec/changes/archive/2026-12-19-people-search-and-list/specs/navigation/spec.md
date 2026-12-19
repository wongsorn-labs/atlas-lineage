## MODIFIED Requirements

### Requirement: Single Top Bar And Four Views
The system SHALL use one top bar on every screen size, with no sidebar, and SHALL offer five views of the same people: hierarchy (the default), family chart, map, timeline and people.

#### Scenario: Top bar contents
- **WHEN** a signed-in user opens the app
- **THEN** the top bar shows the group switcher, a person search and a user menu, and a floating button adds a person

#### Scenario: User menu
- **WHEN** the user opens the menu
- **THEN** it holds group management, the group's custom fields (owners only), link requests, settings and sign-out

#### Scenario: View switcher on phones
- **WHEN** the screen is narrower than the `sm` breakpoint
- **THEN** the view switcher shows icons only, and each button keeps its view name as its accessible name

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

## ADDED Requirements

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
