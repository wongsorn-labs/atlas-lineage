# mcp-connector Specification

## Purpose

Let a user connect Claude, or another MCP client, to their own Atlas Lineage account to ask about the people they know, and to add and edit them.

## Requirements

### Requirement: Remote MCP Server
The system SHALL serve a stateless MCP server at `/api/mcp` over Streamable HTTP, with tools to look up the user's people.

#### Scenario: Finding someone by a clue
- **WHEN** a connected app calls `search_people` with a clue such as a place, a custom detail or a group name
- **THEN** the system returns the matching people from all of the user's Families and contacts, by the same rules as the app's own search, and says what matched

#### Scenario: Tools say whether they write
- **WHEN** a connected app lists the tools
- **THEN** each is marked as reading or writing, so the app can ask the user before a write

### Requirement: Same Visibility As The App
The system SHALL limit every tool to what the signed-in user can see in the app, and MUST NOT send photos.

#### Scenario: Person the user cannot see
- **WHEN** a tool is given the id of a person outside the user's Families and contacts
- **THEN** it answers that the person was not found, the same as for an id that does not exist

#### Scenario: Restricted custom field
- **WHEN** the user is a viewer in a person's Family
- **THEN** the values of that Family's restricted fields are left out and cannot be searched

### Requirement: Adding And Editing People
The system SHALL let a connected app add and edit people only where the signed-in user may, and MUST NOT let it delete anyone or change relationships, photos or the timeline.

#### Scenario: New person without a Family
- **WHEN** `add_person` is called without a Family
- **THEN** the person is added to the user's private contacts

#### Scenario: Family the user cannot edit
- **WHEN** a tool would write to a Family where the user is a viewer or not a member
- **THEN** nothing is saved and the answer says why

#### Scenario: Partial edit
- **WHEN** `update_person` is given some values
- **THEN** only those change, and the person's other details and custom fields stay

#### Scenario: Buddhist year
- **WHEN** a birth or death year is in the future, as an unconverted Buddhist year is
- **THEN** the system refuses it and says how to convert it

### Requirement: Sign-In With Consent
The system SHALL let an app connect only after the user signs in with their own account and allows it on a consent page.

#### Scenario: First connection
- **WHEN** an app calls `/api/mcp` without a valid token
- **THEN** the system answers `401` with a `WWW-Authenticate` header that points to metadata naming Supabase Auth as the authorization server

#### Scenario: Consent page
- **WHEN** Supabase sends the user to `/oauth/consent`
- **THEN** a visitor signs in first and returns to the same request, and the page shows the app's name, the address it returns to and what it can do before the user allows or refuses it

### Requirement: Connected Apps Are Confined
The system SHALL accept a token issued to a connected app only on the MCP server.

#### Scenario: App token used as a web session
- **WHEN** a token issued to a connected app is sent to any other signed-in endpoint
- **THEN** the system answers `401 Unauthorized`

#### Scenario: Web session used on the MCP server
- **WHEN** a web session's token is sent to `/api/mcp`
- **THEN** the system answers `401 Unauthorized`

### Requirement: Contact Details Through Connected Apps
The system SHALL let a connected app read, search and edit the job title and contact channels of the people it can already see or edit, and the consent page SHALL name phone numbers and emails among what the app can read.

#### Scenario: Editing contacts
- **WHEN** `update_person` is given `contacts`
- **THEN** that list replaces the person's contact channels, and the tool's description says so
