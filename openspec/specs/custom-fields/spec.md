# custom-fields Specification

## Purpose
Let a group's owner define extra fields for the people in that group, with typed, validated, optionally restricted values.
## Requirements

### Requirement: Group Owners Define Custom Fields
The system SHALL let the owner of a tree define extra fields for the people in that tree, each with a label, category, value type and visibility, without a database migration.

#### Scenario: Owner creates a field
- **WHEN** the tree's owner POSTs `/api/field-definitions?treeId=:treeId` with a `label` of at most 60 characters
- **THEN** the system creates the field with a generated unique `key` (or the supplied lowercase `key`), `category` defaulting to `general`, `valueType` defaulting to `text` (one of `text`, `number`, `date`, `longtext`) and `visibility` defaulting to `members` (or `restricted`)

#### Scenario: Only the owner can change fields
- **WHEN** a member whose role is `editor` or `viewer` POSTs, PATCHes or DELETEs a field definition
- **THEN** the system responds with `403 Forbidden`

#### Scenario: Duplicate key refused
- **WHEN** the owner creates a field with a `key` that another field of the same tree already uses
- **THEN** the system responds with `409 Conflict` and creates nothing

#### Scenario: Members list the fields
- **WHEN** any member GETs `/api/field-definitions?treeId=:treeId`
- **THEN** the system returns the tree's fields ordered by category

#### Scenario: Editing a field
- **WHEN** the owner PATCHes a field
- **THEN** only `label`, `category` and `visibility` can change; the `key` and `valueType` stay as created

### Requirement: Custom Field Values Are Validated
The system SHALL accept a person's custom-field values only for fields defined in the person's tree and only in a form that matches each field's type.

#### Scenario: Value types
- **WHEN** a person is saved with `attributes`
- **THEN** a `number` field accepts a number or numeric string (stored as a number), a `date` field accepts `YYYY`, `YYYY-MM` or `YYYY-MM-DD`, `text` and `longtext` fields accept strings, and an empty string or null clears the value

#### Scenario: Wrong type or unknown field
- **WHEN** a value does not match its field's type, or its key is not a field of the tree
- **THEN** the system responds with `400 Bad Request` and saves nothing

### Requirement: Restricted Fields Are Hidden From Viewers
The system SHALL omit values of `restricted` fields from responses to members whose role is only `viewer`.

#### Scenario: Viewer and editor read the same person
- **WHEN** a person has a value for a `restricted` field
- **THEN** a viewer's response omits it and an editor's or owner's response includes it
