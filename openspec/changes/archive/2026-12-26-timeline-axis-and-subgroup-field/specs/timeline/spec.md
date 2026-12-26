## MODIFIED Requirements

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
