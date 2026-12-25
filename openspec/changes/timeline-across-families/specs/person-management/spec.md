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

### Requirement: Move A Contact To A Family
The system SHALL let a user move one of their contacts to a Family they are an editor or owner of, or to a new Family named in the same request, keeping the person's id, details, photo and periods.

#### Scenario: New Family of their own surname
- **WHEN** the user moves a contact and chooses a new Family
- **THEN** the name is prefilled from the contact's surname when they have one, and the system creates the Family with the user as owner and moves the person there

#### Scenario: Existing Family
- **WHEN** the user moves a contact to a Family where they are an editor or owner
- **THEN** the person is in that Family for all of its members, any custom field that holds a value is defined there if it was not already, and the user's periods stay private to them

#### Scenario: Restricted value
- **WHEN** a restricted custom field holds a value and the destination has a field of the same key or label that viewers can read
- **THEN** the value goes to a separate restricted field instead

#### Scenario: Not allowed
- **WHEN** the user is only a `viewer` of the chosen Family, or is not a member of it
- **THEN** the system responds with `403 Forbidden` or `404 Not Found` and moves nothing
