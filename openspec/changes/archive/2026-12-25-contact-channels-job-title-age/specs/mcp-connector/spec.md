## ADDED Requirements

### Requirement: Contact Details Through Connected Apps
The system SHALL let a connected app read, search and edit the job title and contact channels of the people it can already see or edit, and the consent page SHALL name phone numbers and emails among what the app can read.

#### Scenario: Editing contacts
- **WHEN** `update_person` is given `contacts`
- **THEN** that list replaces the person's contact channels, and the tool's description says so
