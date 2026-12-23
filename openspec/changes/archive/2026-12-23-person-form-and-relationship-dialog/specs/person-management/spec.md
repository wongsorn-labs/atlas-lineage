## ADDED Requirements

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

### Requirement: Birthplace Pins Thai Provinces
The person form SHALL offer the 77 Thai provinces as birthplaces and SHALL fill in the province's coordinates when one is named, without calling any outside service.

#### Scenario: Naming a province
- **WHEN** the birthplace is a province name in Thai or English
- **THEN** the coordinates are set to that province's capital and the form says it is pinned on the map

#### Scenario: Naming somewhere else
- **WHEN** the birthplace is changed to text that is not a province
- **THEN** coordinates that came from a province are cleared, and coordinates the user entered are kept
