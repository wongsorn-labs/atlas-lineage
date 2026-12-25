## ADDED Requirements

### Requirement: Move A Person From A Family To Contacts
The system SHALL let an editor or owner of a Family move one of its people to their own contacts space, keeping the person's id, details, photo and periods.

#### Scenario: Move
- **WHEN** an editor confirms moving a person who has no relationships and is not linked to another Family
- **THEN** the person leaves the Family for all of its members and is in the editor's contacts, and any custom field that holds a value is defined in the contacts space if it was not already

#### Scenario: Part of the lineage
- **WHEN** the person has a relationship, or has a pending or approved link to another Family
- **THEN** the system responds with `409 Conflict`, says why, and moves nothing

#### Scenario: Not allowed
- **WHEN** a `viewer` tries to move a person, or the person is only linked into the Family
- **THEN** the system responds with `403 Forbidden`
