# timeline Specification

## Purpose
Record when each person was known through which group, and show those groups as an ordered, year-based timeline.

## Requirements

### Requirement: Record When You Knew Someone In A Group
The system SHALL let an editor or owner record that a person was known through a named group between two years, with an open end meaning the connection is ongoing.

#### Scenario: Add a period
- **WHEN** an editor POSTs `/api/periods` with `treeId`, `personId`, a `groupName` of 1 to 60 characters, a `fromYear`, and optionally a `toYear`
- **THEN** the system stores the period, creating the group if no group of that tree has that name, and a missing `toYear` means ongoing

#### Scenario: Year rules
- **WHEN** a year is outside 1800 to 2600, or `toYear` is earlier than `fromYear`, or the group name is blank
- **THEN** the system responds with `400 Bad Request` and stores nothing

#### Scenario: Person must belong to the tree
- **WHEN** `personId` is not a person of the tree
- **THEN** the system responds with `404 Not Found`

#### Scenario: Viewers read, editors write
- **WHEN** a viewer GETs `/api/periods?treeId=:treeId`
- **THEN** the system returns the tree's periods ordered by `fromYear`, while a viewer's POST or DELETE is refused with `403 Forbidden`

### Requirement: Groups Are Unique By Normalised Name
The system SHALL treat group names that differ only by letter case or by leading, trailing or repeated spaces as the same group within a tree.

#### Scenario: Name variants share one group
- **WHEN** periods are added under `Club friends` and `  club   FRIENDS `
- **THEN** both belong to a single group

### Requirement: Rename, Merge, Reorder And Delete Groups
The system SHALL let an editor or owner rename groups, merge them, set their order, and delete empty groups.

#### Scenario: Rename
- **WHEN** an editor PATCHes `/api/groups/:id` with a new `name` that no other group uses
- **THEN** the group is renamed and the response has `merged: false`

#### Scenario: Renaming onto an existing name merges
- **WHEN** the new name matches another group of the tree after normalisation
- **THEN** every period of the renamed group moves to the existing group, the renamed group is removed, and the response has `merged: true`

#### Scenario: Save a new order
- **WHEN** an editor PATCHes `/api/groups/order` with `groupIds` listing every group of the tree exactly once
- **THEN** each group's `sortOrder` becomes its position, and a list that omits a group, repeats one, or names a group of another tree is rejected with `400 Bad Request`

#### Scenario: Delete only an empty group
- **WHEN** an editor DELETEs a group that has no periods
- **THEN** it is deleted with `204 No Content`; a group that still has periods is refused with `409 Conflict`

### Requirement: Timeline View
The system SHALL show the groups as lanes in their saved order, each with its people placed by the years they were known, and SHALL let editors reorder lanes by dragging.

#### Scenario: Wide screens
- **WHEN** the timeline is shown at the `md` breakpoint or wider
- **THEN** a year axis with decade guide lines is drawn, cards are placed by year, overlapping cards are stacked in separate rows, and ongoing periods run to the end of the axis

#### Scenario: Range of the year axis
- **WHEN** the year axis is drawn
- **THEN** it ends at the current year, which is written on it, and starts at the earliest period or ten years ago, whichever is earlier; a period that ends later is cut off there

#### Scenario: Phones
- **WHEN** the timeline is shown below the `md` breakpoint
- **THEN** each group lists its people in year order with their years, without horizontal scrolling

#### Scenario: Reorder by drag or keyboard
- **WHEN** an editor drags a group's handle, or focuses it and uses Space, the arrow keys and Space
- **THEN** the new order is shown at once, saved in a single request, and restored if saving fails

### Requirement: Subgroups
The system SHALL let a user put a timeline group inside another of their own groups, one level deep, and SHALL count everyone in a subgroup as also being in its group.

#### Scenario: Create a subgroup
- **WHEN** a user POSTs `/api/groups` with a `name`, a `parentId` and optionally `periodIds`
- **THEN** the subgroup is created and those periods move into it from the parent, and periods outside the parent are left alone

#### Scenario: Name already used
- **WHEN** the name matches another of the user's groups after normalisation
- **THEN** the system responds with `409 Conflict` and creates nothing

#### Scenario: Move a group in or out
- **WHEN** a user PATCHes `/api/groups/:id` with a `parentId` of another group, or `null`
- **THEN** the group becomes a subgroup of it, or a group of its own, and keeps its periods

#### Scenario: One level only
- **WHEN** the parent is itself a subgroup, or the group being moved has subgroups or is its own parent
- **THEN** the system refuses with `400 Bad Request` or `409 Conflict` and changes nothing

#### Scenario: Merging or deleting a group that has subgroups
- **WHEN** a group with subgroups is merged into another group, or is deleted
- **THEN** its subgroups are kept: under the group it merged into, beside that group when it is a subgroup, or at the top after a delete

#### Scenario: On the timeline
- **WHEN** a group has subgroups
- **THEN** their lanes are shown inside its lane and can be reordered among themselves

#### Scenario: Finding people
- **WHEN** a user filters people by a group, or searches for its name
- **THEN** people of its subgroups are included, and are shown as known through `Group › Subgroup`

### Requirement: Pick The Group From A List
The system SHALL let the user pick a period's group from a list of their main groups, SHALL offer the subgroups of a group only once that group is picked, and SHALL ask for a typed name only for a new group.

#### Scenario: Existing group
- **WHEN** the user adds or edits a period
- **THEN** they pick one of their main groups, and none is chosen for them when adding

#### Scenario: Subgroup
- **WHEN** the picked group has subgroups
- **THEN** a second field offers them, starting at "not in a subgroup", and it is not shown for a group without subgroups

#### Scenario: Adding a person
- **WHEN** the add-person form asks how the user knows them
- **THEN** it offers the main groups, and the subgroups of the one chosen

#### Scenario: New group
- **WHEN** the user chooses to add a new group, or has no groups yet
- **THEN** a field for its name is shown, and saving creates the group
