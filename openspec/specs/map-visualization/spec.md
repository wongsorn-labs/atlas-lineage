# map-visualization Specification

## Purpose
Render persons and their relationships on a Leaflet world map, plotting markers by birth coordinates and connecting related persons with typed, colored lines. The initial view (center/zoom, tile style) is user-configurable — see the "appearance" capability for the default-country and theme-toggle requirements that drive it.
## Requirements
### Requirement: Render Person Markers on a World Map
The system SHALL show every person who has both a non-null `birthLat` and `birthLng` on a labelled pin, SHALL join people whose pins would cover each other into one pin, and SHALL omit persons missing either coordinate.

#### Scenario: Person with coordinates is mappable
- **WHEN** the map loads and a person has both `birthLat` and `birthLng` set
- **THEN** a pin at those coordinates shows their photo or initials, their nickname and their birthplace

#### Scenario: People close together share a pin
- **WHEN** two or more people were born in the same place, or so near that their pins would overlap at the current zoom
- **THEN** one pin shows up to three faces, two nicknames, how many more there are, and the birthplaces, and zooming in separates people born in different places

#### Scenario: Person without coordinates is not mappable
- **WHEN** a person has a null `birthLat` or `birthLng`
- **THEN** no marker is rendered for that person, but the person can still be found with the search and appears in the other views
### Requirement: Draw Relationship Lines Between Mappable Persons
The system SHALL draw a colored polyline between two persons' markers for every relationship where both persons have coordinates, and SHALL skip relationships where either person lacks coordinates.

#### Scenario: Both endpoints mappable
- **WHEN** a relationship connects two persons on different pins
- **THEN** the map draws a `Polyline` between those pins, colored according to the relationship `type` (parent=green, child=blue, sibling=yellow, spouse=pink, partner=purple)

#### Scenario: One endpoint not mappable
- **WHEN** a relationship connects a person with coordinates to a person without coordinates
- **THEN** no line is drawn for that relationship

#### Scenario: Both on one pin
- **WHEN** the two persons share a pin
- **THEN** no line is drawn between them until zooming in separates them

### Requirement: Marker Selection Opens The Person Panel
The system SHALL keep the selected person shared between the map and the rest of the app, and SHALL show the selected person's card in the person panel.

#### Scenario: Selecting a marker highlights it and opens the card
- **WHEN** a user clicks a person's pin on the map, or chooses them from the list that a shared pin opens
- **THEN** that pin is visually marked as selected and the person's card opens in the person panel

#### Scenario: Selected person is deleted or no longer loaded
- **WHEN** the currently selected person is no longer present in the loaded persons list
- **THEN** the selection is cleared automatically and the panel closes
### Requirement: Everyone Can Be Brought Into View
The system SHALL offer a button on the map that frames everyone who has a pin.

#### Scenario: Showing everyone
- **WHEN** the user presses "Show everyone"
- **THEN** the map moves and zooms so that every pin is in view

### Requirement: Leaflet Default Icon Path Fix
The system SHALL override Leaflet's default marker icon URL resolution so that marker icons load correctly under the Vite bundler.

#### Scenario: App loads with working default icons
- **WHEN** the web app initializes `MapView`
- **THEN** it deletes `L.Icon.Default.prototype._getIconUrl` and calls `L.Icon.Default.mergeOptions` with Vite-resolved asset URLs, so default markers render without broken image icons

