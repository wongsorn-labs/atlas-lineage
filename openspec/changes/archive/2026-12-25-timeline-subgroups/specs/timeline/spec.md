## ADDED Requirements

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
