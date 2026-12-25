# person-management Specification

## Purpose
Provide CRUD operations for person records within a family tree: a required nickname, optional full name, dates, birth coordinates, custom-field values and a photo, with sensitive fields encrypted, behind authentication and tree membership.

## Requirements

### Requirement: Create Person
The system SHALL allow an editor or owner of a tree to create a person in that tree with a required nickname and optional full name, gender, birth/death dates, birth coordinates, birth place, notes, custom-field values (`attributes`) and a photo.

#### Scenario: Minimal valid person
- **WHEN** a client POSTs `/api/persons` with a `treeId` and only a non-empty `nickname` of at most 60 characters
- **THEN** the system creates the person, stores the nickname as the full `name` too, leaves every optional field null or empty, and returns the record including generated `id`, `createdAt`, and `updatedAt`

#### Scenario: Full person with coordinates
- **WHEN** a client POSTs `/api/persons` with `nickname`, `name`, `birthYear`, `deathYear`, `birthLat` (-90 to 90), `birthLng` (-180 to 180), `birthPlace`, and `notes`
- **THEN** the system creates and returns the person with all fields populated

#### Scenario: Missing or empty nickname
- **WHEN** a client POSTs `/api/persons` without a `nickname` or with an empty string
- **THEN** the system responds with `400 Bad Request` and does not create a record

#### Scenario: Nickname too long
- **WHEN** a client POSTs `/api/persons` with a `nickname` longer than 60 characters
- **THEN** the system responds with `400 Bad Request` and does not create a record

#### Scenario: Out-of-range coordinates rejected
- **WHEN** a client POSTs `/api/persons` with `birthLat` outside [-90, 90] or `birthLng` outside [-180, 180]
- **THEN** the system responds with `400 Bad Request` and does not create a record

#### Scenario: Photo accepted
- **WHEN** a client POSTs `/api/persons` with a `photo` that is a `jpeg`, `png` or `webp` base64 data URL of at most 200,000 characters
- **THEN** the system stores the photo encrypted and returns it on later reads

#### Scenario: Photo rejected
- **WHEN** a client POSTs `/api/persons` with a `photo` that is not an image data URL of those types, or is longer than 200,000 characters
- **THEN** the system responds with `400 Bad Request` and does not create a record

#### Scenario: Custom-field values
- **WHEN** a client POSTs `/api/persons` with `attributes` whose keys are all field definitions of the same tree and whose values match each field's type
- **THEN** the system stores the values and returns them as `attributes`

#### Scenario: Unknown custom field rejected
- **WHEN** a client POSTs `/api/persons` with an `attributes` key that is not a field definition of the tree
- **THEN** the system responds with `400 Bad Request` and does not create a record

### Requirement: List and Retrieve Persons
The system SHALL allow a member of a tree to list that tree's persons and retrieve one by id, and SHALL hide restricted custom-field values from members whose role is only `viewer`.

#### Scenario: List a tree's persons
- **WHEN** a member GETs `/api/persons?treeId=:treeId`
- **THEN** the system returns the tree's persons plus any persons linked into it by an approved link, with encrypted fields decrypted

#### Scenario: Viewer does not see restricted values
- **WHEN** a member whose role is `viewer` reads a person whose `attributes` include a value for a field defined with `visibility = 'restricted'`
- **THEN** that key is absent from the returned `attributes`, while editors and owners receive it

#### Scenario: Retrieve existing person
- **WHEN** a client GETs `/api/persons/:id?treeId=:treeId` for a person visible to that tree
- **THEN** the system returns that person record

#### Scenario: Retrieve missing person
- **WHEN** a client GETs `/api/persons/:id?treeId=:treeId` for an id that does not exist in that tree
- **THEN** the system responds with `404 Not Found`

### Requirement: Update Person
The system SHALL allow an editor or owner to partially update a person's fields, applying the same validation as creation, and SHALL NOT allow editing a person that only appears in the tree through a link from another tree.

#### Scenario: Partial update
- **WHEN** a client PATCHes `/api/persons/:id` with a subset of updatable fields (e.g. only `notes`, or only `photo: null` to remove the photo)
- **THEN** the system updates only the provided fields, refreshes `updatedAt`, and returns the updated record

#### Scenario: Update non-existent person
- **WHEN** a client PATCHes `/api/persons/:id` for an id that does not exist
- **THEN** the system responds with `404 Not Found`

#### Scenario: Linked person from another tree is read-only
- **WHEN** a client PATCHes a person that is visible to the tree only through an approved link and belongs to another tree
- **THEN** the system responds with `403 Forbidden` and does not modify the person

### Requirement: Delete Person
The system SHALL allow an authenticated user to delete a person, which cascades to remove that person's relationships.

#### Scenario: Delete existing person
- **WHEN** a client DELETEs `/api/persons/:id` for an id that exists
- **THEN** the system removes the person, removes any relationships referencing that person (via database cascade), and responds with `204 No Content`

#### Scenario: Delete non-existent person
- **WHEN** a client DELETEs `/api/persons/:id` for an id that does not exist
- **THEN** the system responds with `404 Not Found`

### Requirement: Authentication and Tree Membership Required
The system SHALL require a valid authenticated session and membership of the requested tree for all person endpoints, and SHALL scope every result to that tree.

#### Scenario: Unauthenticated request rejected
- **WHEN** a client calls any `/api/persons*` endpoint without a valid `access_token` cookie
- **THEN** the system responds with `401 Unauthorized`

#### Scenario: Missing tree id
- **WHEN** a client calls a person endpoint without a `treeId`
- **THEN** the system responds with `400 Bad Request`

#### Scenario: Non-member cannot read a tree
- **WHEN** an authenticated user who is not a member of the tree calls a person endpoint for that `treeId`
- **THEN** the system responds with `404 Not Found`

#### Scenario: Viewer cannot write
- **WHEN** a member whose role is only `viewer` creates, updates or deletes a person
- **THEN** the system responds with `403 Forbidden`

### Requirement: Person Form Asks For Little And Always Fits
The person form SHALL ask only for the nickname up front, SHALL keep every other field in sections the user can open, and SHALL keep its save button on screen at every screen size.

#### Scenario: Form taller than the screen
- **WHEN** the form is taller than the screen
- **THEN** its content scrolls while the save and cancel buttons stay visible

#### Scenario: Sections
- **WHEN** a new person is being added
- **THEN** the birth and death, full name and gender, custom-field and notes sections start closed, and when an existing person is edited the sections that hold data start open

#### Scenario: Invalid value in a closed section
- **WHEN** the user saves and a value inside a section is not valid
- **THEN** that section opens and shows what to fix, in the language of the app

#### Scenario: Known through a group
- **WHEN** the user picks a group, or names a new one, and gives a year while adding a person
- **THEN** the person is saved with an ongoing period in that group from that year

#### Scenario: Saving fails
- **WHEN** the person or their group cannot be saved
- **THEN** the form stays open with a message, and saving again does not add the person twice

#### Scenario: Clearing a value
- **WHEN** the user empties a field of an existing person and saves
- **THEN** the stored value is removed

### Requirement: Thai Birthplace Picker
The person form SHALL let the user choose a Thai birthplace step by step, a province, then a district in it, then a subdistrict in that district, stopping at any step, and SHALL pin the finest chosen part on the map without calling any outside geocoding service.

#### Scenario: Narrowing down
- **WHEN** the user chooses a province
- **THEN** the district list holds only that province's districts, the subdistrict list only those of the chosen district, and only that province's names are downloaded

#### Scenario: Saving the choice
- **WHEN** the user chooses เชียงราย, เวียงแก่น and ม่วงยาย
- **THEN** the birthplace is saved as "ม่วงยาย, เวียงแก่น, เชียงราย", in the language the app is shown in, with the subdistrict's coordinates

#### Scenario: Stopping early
- **WHEN** the user chooses only a province, or a province and a district
- **THEN** the pin is the province's capital or a point inside the district

#### Scenario: Opening a saved place
- **WHEN** the form opens for someone whose saved birthplace names a Thai place in Thai or English
- **THEN** the lists show it, and a missing pin, or one that came only from its province or district, moves to the finest part

#### Scenario: Subdistrict without published coordinates
- **WHEN** the chosen subdistrict has no coordinates in the data
- **THEN** the pin is its district's and the form names the district

#### Scenario: Somewhere else
- **WHEN** the user chooses to type the place, or the saved text holds more than the lists can, such as a hospital
- **THEN** the place is free text, coordinates that came from a chosen place are cleared once the text no longer names it, and coordinates the user entered are kept

#### Scenario: Names cannot be loaded
- **WHEN** the districts fail to load
- **THEN** the form says so, offers to try again, and still saves the birthplace as it is

### Requirement: Job Title And Contact Channels
The system SHALL store an optional job title and up to 30 contact channels per person, each with a type (phone, email, a social network, website or other), a value and an optional label, and SHALL allow several of one type.

#### Scenario: Several of one type
- **WHEN** the user adds two phone numbers and labels one "work"
- **THEN** both are saved in that order, and the card shows both with the label

#### Scenario: Invalid channel rejected
- **WHEN** a client sends a channel with an unknown type, an empty value or a value over 200 characters, or sends more than 30 channels
- **THEN** the system responds with `400 Bad Request` and saves nothing

#### Scenario: Social account without a link
- **WHEN** a Facebook, Instagram, X, TikTok, YouTube, LinkedIn or Telegram channel holds something other than a web link
- **THEN** the form asks for the link to the profile and the API responds with `400 Bad Request`, while a LINE channel takes the ID

#### Scenario: Replacing the list
- **WHEN** a client PATCHes `contactChannels`
- **THEN** the sent list replaces the stored one, null empties it, and leaving it out keeps it

#### Scenario: Opening a channel
- **WHEN** the card shows a phone number, an email, a LINE ID or a web address
- **THEN** it links to the call, the mail or the page, and a value that is none of these, such as a phone number with words in it or a `javascript:` address, is shown as plain text

#### Scenario: Icons on the card
- **WHEN** the card shows basics or contact channels
- **THEN** an icon stands in for each label, a social profile is shown as its logo alone (with the label when it has one), and screen readers still get the words

### Requirement: Age On The Card
The person card SHALL show the age of anyone whose birth year is known.

#### Scenario: Full birth date
- **WHEN** the birth date is complete
- **THEN** the card shows the age in full years as of today

#### Scenario: Birth year only
- **WHEN** the known dates leave it open whether this year's birthday has come
- **THEN** the age is marked as approximate

#### Scenario: Someone who has died
- **WHEN** a death year is recorded
- **THEN** the card shows the age at death beside the death date instead

#### Scenario: Impossible age
- **WHEN** the age would be negative or over 120
- **THEN** no age is shown
