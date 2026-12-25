# mcp-connector Specification

## Purpose

Let a user connect Claude, or another MCP client, to their own Atlas Lineage account and ask about the people they know, without giving it any way to change them.

## Requirements

### Requirement: Remote MCP Server
The system SHALL serve a stateless MCP server at `/api/mcp` over Streamable HTTP whose tools only read data.

#### Scenario: Finding someone by a clue
- **WHEN** a connected app calls `search_people` with a clue such as a place, a custom detail or a group name
- **THEN** the system returns the matching people from all of the user's Families and contacts, by the same rules as the app's own search, and says what matched

#### Scenario: No tool writes
- **WHEN** a connected app lists the tools
- **THEN** every tool is marked read-only, and none adds, changes or deletes data

### Requirement: Same Visibility As The App
The system SHALL limit every tool to what the signed-in user can see in the app, and MUST NOT send photos.

#### Scenario: Person the user cannot see
- **WHEN** a tool is given the id of a person outside the user's Families and contacts
- **THEN** it answers that the person was not found, the same as for an id that does not exist

#### Scenario: Restricted custom field
- **WHEN** the user is a viewer in a person's Family
- **THEN** the values of that Family's restricted fields are left out and cannot be searched

### Requirement: Sign-In With Consent
The system SHALL let an app connect only after the user signs in with their own account and allows it on a consent page.

#### Scenario: First connection
- **WHEN** an app calls `/api/mcp` without a valid token
- **THEN** the system answers `401` with a `WWW-Authenticate` header that points to metadata naming Supabase Auth as the authorization server

#### Scenario: Consent page
- **WHEN** Supabase sends the user to `/oauth/consent`
- **THEN** a visitor signs in first and returns to the same request, and the page shows the app's name, the address it returns to and what it can read before the user allows or refuses it

### Requirement: Connected Apps Are Confined
The system SHALL accept a token issued to a connected app only on the MCP server.

#### Scenario: App token used as a web session
- **WHEN** a token issued to a connected app is sent to any other signed-in endpoint
- **THEN** the system answers `401 Unauthorized`

#### Scenario: Web session used on the MCP server
- **WHEN** a web session's token is sent to `/api/mcp`
- **THEN** the system answers `401 Unauthorized`
