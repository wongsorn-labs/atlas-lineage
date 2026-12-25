## ADDED Requirements

### Requirement: Contacts Can Be Found
The system SHALL include the user's contacts in the top-bar search and the people view, marked as contacts, without showing them in the Family's chart, hierarchy or map.

#### Scenario: Search
- **WHEN** a contact matches what the user types in the top-bar search
- **THEN** the contact is among the results with a contact label, and choosing it opens their card without the action to add a relationship

#### Scenario: People view
- **WHEN** the user opens the people view
- **THEN** it lists the open Family's people, and the user can switch it to contacts or to both
