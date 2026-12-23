# relationship-management Specification

## Purpose
Provide CRUD operations for typed relationship edges between two persons of a tree, optionally tagged with a family side, including cascade cleanup when a related person is deleted, and a kinship hierarchy built from them.
## Requirements
### Requirement: Create Relationship
The system SHALL allow an editor or owner to create a directed, typed relationship between two persons of the tree, optionally recording which family line it belongs to.

#### Scenario: Valid relationship
- **WHEN** a client POSTs `/api/relationships` with a `treeId`, a positive integer `personId`, a positive integer `relatedPersonId`, and `type` equal to one of `parent`, `child`, `sibling`, `spouse`, `partner`
- **THEN** the system creates and returns the relationship with generated `id` and `createdAt`

#### Scenario: Family side recorded
- **WHEN** a client POSTs a relationship with `side` equal to `paternal` or `maternal`
- **THEN** the system stores the side and returns it; any other `side` value is rejected with `400 Bad Request`, and omitting it stores null

#### Scenario: Person not in the tree
- **WHEN** either person is not visible to the given tree
- **THEN** the system responds with `404 Not Found` and does not create a record

#### Scenario: Invalid relationship type rejected
- **WHEN** a client POSTs `/api/relationships` with a `type` value outside the allowed enum
- **THEN** the system responds with `400 Bad Request` and does not create a record

#### Scenario: Non-positive person id rejected
- **WHEN** a client POSTs `/api/relationships` with `personId` or `relatedPersonId` that is zero, negative, or not an integer
- **THEN** the system responds with `400 Bad Request`
### Requirement: List Relationships
The system SHALL allow a member of a tree to list that tree's relationships, or only those involving a specific person.

#### Scenario: List a tree's relationships
- **WHEN** a client GETs `/api/relationships?treeId=:treeId`
- **THEN** the system returns every relationship of that tree

#### Scenario: List relationships for a person
- **WHEN** a client GETs `/api/relationships/person/:personId?treeId=:treeId`
- **THEN** the system returns every relationship in that tree where the person is either `personId` or `relatedPersonId`
### Requirement: Delete Relationship
The system SHALL allow an authenticated user to delete a relationship by id.

#### Scenario: Delete existing relationship
- **WHEN** a client DELETEs `/api/relationships/:id` for an id that exists
- **THEN** the system removes the relationship and responds with `204 No Content`

#### Scenario: Delete non-existent relationship
- **WHEN** a client DELETEs `/api/relationships/:id` for an id that does not exist
- **THEN** the system responds with `404 Not Found`

### Requirement: Cascade Delete on Person Removal
The system SHALL automatically remove relationships that reference a deleted person via a database-level foreign key cascade.

#### Scenario: Deleting a person removes its relationships
- **WHEN** a person referenced by one or more relationships (as `personId` or `relatedPersonId`) is deleted
- **THEN** all relationship rows referencing that person are also deleted, with no orphaned relationships remaining

### Requirement: Kinship Hierarchy Around a Person
The system SHALL build, for any person of the tree, a list of their relatives up to three relationship hops away, each with a generation offset, a role and a kinship label, so clients can show a hierarchy centred on that person.

#### Scenario: Hierarchy for a person
- **WHEN** a member GETs `/api/relationships/hierarchy?treeId=:treeId&rootId=:personId`
- **THEN** the system returns the person as `self` (generation 0) followed by relatives, each with `personId`, `generation` (negative for older, positive for younger), `role`, `label`, `name`, `nickname` and `photo`

#### Scenario: Unknown root
- **WHEN** `rootId` is not a person of the tree
- **THEN** the system responds with `404 Not Found`

#### Scenario: Grandparent labels follow the family line
- **WHEN** a grandparent is reached through a parent whose relationship has `side = 'paternal'` or `'maternal'`
- **THEN** the label is `ปู่` or `ย่า` for the paternal line and `ตา` or `ยาย` for the maternal line, chosen by the grandparent's gender

#### Scenario: Siblings are found through a shared parent
- **WHEN** two persons share a parent
- **THEN** they are each other's `sibling` at generation 0

#### Scenario: Couples and in-laws
- **WHEN** a person's sibling has a spouse or partner, or the person's spouse or partner has parents
- **THEN** the sibling's spouse is labelled `เขย` or `สะใภ้`, the sibling's partner `แฟนของพี่น้อง`, a spouse's parents `พ่อตา`/`แม่ยาย` (wife) or `พ่อผัว`/`แม่ผัว` (husband), and a partner's parents `พ่อของแฟน`/`แม่ของแฟน`

#### Scenario: Distant relatives without a couple role are left out
- **WHEN** a person is three hops away and is not a sibling's spouse or partner
- **THEN** they are not included in the result

### Requirement: Relationship Form Reads As A Sentence
The relationship form SHALL ask what the chosen person is to the person whose card is open, and SHALL save exactly what its summary sentence says.

#### Scenario: Adding a parent
- **WHEN** the user opens Ton's card, chooses Pom and picks "Parent"
- **THEN** the form shows "Pom is a parent of Ton" and saves a relationship with Pom as `personId`, Ton as `relatedPersonId` and `type` `parent`

#### Scenario: Choosing a person
- **WHEN** the form is open
- **THEN** people are shown by photo or initials and nickname, and can be searched with the same matching as the top-bar search

#### Scenario: Family side
- **WHEN** the relationship is a parent or child
- **THEN** the family side defaults to the parent's gender (father paternal, mother maternal) and the user can change it
