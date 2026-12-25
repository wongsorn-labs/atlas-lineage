## ADDED Requirements

### Requirement: Contacts Space Is Not A Family
The system SHALL give each user exactly one private contacts space for people who belong to no Family, stored as a `family_trees` row with `kind = 'contacts'`, and SHALL NOT present it as a Family.

#### Scenario: Created once
- **WHEN** a user who has no contacts space signs in
- **THEN** one is created with that user as its only member, and `GET /api/auth/me` returns its id as `contactsTreeId`

#### Scenario: Hidden from Family lists
- **WHEN** the user lists their Families or the trash
- **THEN** the contacts space is not included

#### Scenario: Does not replace the personal Family
- **WHEN** a new user signs in for the first time
- **THEN** they still get a personal Family as their primary tree, whether or not the contacts space exists already

#### Scenario: Family actions refused
- **WHEN** a client tries to rename or delete a contacts space, add or invite a member, link a person into it, create a relationship in it or make it primary
- **THEN** the system responds with `400 Bad Request` and changes nothing

#### Scenario: Someone else asks for a contact
- **WHEN** a client requests a link to a person who is in a contacts space
- **THEN** the system responds with `404 Not Found`, as for a person who does not exist
