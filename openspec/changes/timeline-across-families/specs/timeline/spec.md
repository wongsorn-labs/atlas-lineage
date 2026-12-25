## REMOVED Requirements

### Requirement: Record When You Knew Someone In A Group
**Reason**: Periods belong to a user instead of a Family, so the Family's role rules no longer apply to them.
**Migration**: Replaced by "Record A Period On Your Own Timeline". Existing periods move to the Family's owner.

## MODIFIED Requirements

### Requirement: Groups Are Unique By Normalised Name
The system SHALL treat group names that differ only by letter case or by leading, trailing or repeated spaces as the same group within one user's timeline.

#### Scenario: Name variants share one group
- **WHEN** periods are added under `Club friends` and `  club   FRIENDS `
- **THEN** both belong to a single group

#### Scenario: One group across Families
- **WHEN** a user adds people from two Families under the same group name
- **THEN** both are in one group on the timeline

### Requirement: Rename, Merge, Reorder And Delete Groups
The system SHALL let a user rename, merge, reorder and delete the groups of their own timeline, and SHALL respond with `404 Not Found` for a group of another user.

#### Scenario: Rename
- **WHEN** a user PATCHes `/api/groups/:id` with a new `name` that none of their other groups uses
- **THEN** the group is renamed and the response has `merged: false`

#### Scenario: Renaming onto an existing name merges
- **WHEN** the new name matches another of the user's groups after normalisation
- **THEN** every period of the renamed group moves to the existing group, the renamed group is removed, and the response has `merged: true`

#### Scenario: Save a new order
- **WHEN** a user PATCHes `/api/groups/order` with `groupIds` listing every one of their groups exactly once
- **THEN** each group's `sortOrder` becomes its position, and a list that omits a group, repeats one, or names a group of another user is rejected with `400 Bad Request`

#### Scenario: Delete only an empty group
- **WHEN** a user DELETEs a group that has no periods
- **THEN** it is deleted with `204 No Content`; a group that still has periods, including hidden ones, is refused with `409 Conflict`

## ADDED Requirements

### Requirement: Record A Period On Your Own Timeline
The system SHALL let a signed-in user record on their own timeline that a person was known through a named group between two years, with an open end meaning the connection is ongoing.

#### Scenario: Add a period
- **WHEN** a user POSTs `/api/periods` with `personId`, a `groupName` of 1 to 60 characters, a `fromYear`, and optionally a `toYear`
- **THEN** the system stores the period on that user's timeline, creating the group if the user has none with that name, and a missing `toYear` means ongoing

#### Scenario: Year rules
- **WHEN** a year is outside 1800 to 2600, or `toYear` is earlier than `fromYear`, or the group name is blank
- **THEN** the system responds with `400 Bad Request` and stores nothing

#### Scenario: Person must be visible to the user
- **WHEN** `personId` is neither in the user's contacts space nor visible in a Family they are a member of
- **THEN** the system responds with `404 Not Found`

#### Scenario: Viewer of a Family
- **WHEN** a user whose role in a Family is only `viewer` adds a period for one of its people
- **THEN** the period is stored on their own timeline and nothing in that Family changes

### Requirement: Edit A Period
The system SHALL let a user change the group and years of a period on their own timeline, and SHALL respond with `404 Not Found` for a period of another user.

#### Scenario: Change the years
- **WHEN** a user PATCHes `/api/periods/:id` with a `groupName`, a `fromYear` and a `toYear` that is a year or `null`
- **THEN** the period is updated, `null` makes it ongoing, and the group is created if the user has none with that name

#### Scenario: Same rules as adding
- **WHEN** `toYear` is missing, a year is outside 1800 to 2600, `toYear` is earlier than `fromYear`, or the group name is blank
- **THEN** the system responds with `400 Bad Request` and changes nothing

#### Scenario: Where to edit
- **WHEN** the user chooses a period on a person's card or in the add-period dialog's list
- **THEN** a dialog opens with its current values, where it can be changed or deleted

### Requirement: One Timeline Across Families
The system SHALL give each user one timeline that covers the people of every Family they are a member of and their contacts, and SHALL NOT add a person to a Family because they are on the timeline.

#### Scenario: Same timeline in every Family
- **WHEN** the user switches Family
- **THEN** the timeline shows the same groups and people

#### Scenario: Choosing a person
- **WHEN** the user adds a period
- **THEN** they can search by name among everyone from `GET /api/timeline/people`, and each result shows its Family's name or that it is a contact

#### Scenario: Someone not in the app yet
- **WHEN** no one matches and the user adds a new person from the picker
- **THEN** the person is created in the user's contacts space and chosen for the period

#### Scenario: Not in the open Family
- **WHEN** a person on the timeline is not in the open Family
- **THEN** they do not appear in its chart, hierarchy or map

### Requirement: A Timeline Is Private To Its User
The system SHALL return a user's groups and periods only to that user, and SHALL return a period only while its person is visible to them.

#### Scenario: Another member of the Family
- **WHEN** two members of one Family each open the timeline
- **THEN** each sees only their own groups and periods

#### Scenario: Access to the person is lost
- **WHEN** the user leaves the person's Family, or it is moved to the trash
- **THEN** the period is hidden, and is shown again if the access returns

#### Scenario: Restricted custom fields
- **WHEN** a person on the timeline is in a Family where the user is only a `viewer`
- **THEN** that Family's restricted custom-field values are not returned

### Requirement: Existing Timelines Move To The Family Owner
The system SHALL move each existing group and period to the timeline of the owner of the Family it was recorded in, without losing a period.

#### Scenario: Owner of two Families with the same group
- **WHEN** both Families have a group with the same normalised name
- **THEN** the owner has one group holding the periods of both
