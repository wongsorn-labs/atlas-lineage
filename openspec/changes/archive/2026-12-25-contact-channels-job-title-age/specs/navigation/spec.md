## ADDED Requirements

### Requirement: Search By Job Title And Contact Details
Search SHALL also match job titles and contact channels, and SHALL say which one matched.

#### Scenario: Phone number written another way
- **WHEN** the user types `0812345678` and a person's phone is stored as `081-234-5678` or `+66 81 234 5678`
- **THEN** that person is found
