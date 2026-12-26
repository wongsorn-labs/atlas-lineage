## ADDED Requirements

### Requirement: Pick The Group From A List
The system SHALL let the user pick a period's group from a list of their groups, with subgroups named `Group › Subgroup`, and SHALL ask for a typed name only for a new group.

#### Scenario: Existing group
- **WHEN** the user adds or edits a period
- **THEN** they pick one of their groups or subgroups, and none is chosen for them when adding

#### Scenario: New group
- **WHEN** the user chooses to add a new group, or has no groups yet
- **THEN** a field for its name is shown, and saving creates the group
