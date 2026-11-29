## MODIFIED Requirements

### Requirement: Render Person Markers on a World Map
The system SHALL render a marker for every person who has both a non-null `birthLat` and `birthLng`, and SHALL omit persons missing either coordinate.

#### Scenario: Person with coordinates is mappable
- **WHEN** the map loads and a person has both `birthLat` and `birthLng` set
- **THEN** a marker for that person is rendered on the Leaflet map at those coordinates

#### Scenario: Person without coordinates is not mappable
- **WHEN** a person has a null `birthLat` or `birthLng`
- **THEN** no marker is rendered for that person, but the person can still be found with the search and appears in the other views

## RENAMED Requirements
- FROM: `### Requirement: Marker Selection Syncs With Sidebar`
- TO: `### Requirement: Marker Selection Opens The Person Panel`

## MODIFIED Requirements

### Requirement: Marker Selection Opens The Person Panel
The system SHALL keep the selected person shared between the map and the rest of the app, and SHALL show the selected person's card in the person panel.

#### Scenario: Selecting a marker highlights it and opens the card
- **WHEN** a user clicks a person's marker on the map
- **THEN** that marker is visually marked as selected and the person's card opens in the person panel

#### Scenario: Selected person is deleted or no longer loaded
- **WHEN** the currently selected person is no longer present in the loaded persons list
- **THEN** the selection is cleared automatically and the panel closes
