## ADDED Requirements

### Requirement: Encrypt Job Title And Contact Channels
The system SHALL encrypt a person's job title and contact channels at rest in the same way as `birthPlace` and `attributes`, and SHALL store SQL NULL when they are empty.

#### Scenario: Not readable in the database
- **WHEN** a person is saved with a job title and contact channels
- **THEN** the `job_title` and `contact_channels` columns hold only encrypted strings
