## MODIFIED Requirements

### Requirement: Default Map Country
The system SHALL let a signed-in user choose a default country for the map to open on, SHALL persist it to their account (not just the browser), and SHALL open on everyone who has a pin when unset, or on a world view when nobody has one.

#### Scenario: User sets a default country
- **WHEN** a user picks a country from the Settings dialog's "Default map country" select
- **THEN** the web app calls `PATCH /api/auth/profile` with the country's ISO 3166-1 alpha-3 code, the system persists it to `profiles.default_country`, and the map immediately re-centers to that country's configured coordinates and zoom

#### Scenario: User clears the default country
- **WHEN** a user selects "Everyone on the map" in the Settings dialog
- **THEN** the system persists `default_country` as `null`, and the map opens framing everyone who has a pin

#### Scenario: Returning user sees their default country
- **WHEN** a user with a saved `default_country` signs in on any device
- **THEN** `GET /api/auth/me` returns their `defaultCountry`, and `MapView` opens centered on that country instead of the world view

#### Scenario: Unrecognized or unset country code
- **WHEN** `defaultCountry` is `null` or does not match any entry in the app's country-to-coordinates table
- **THEN** the map frames everyone who has a pin when it is `null`, and shows the world view (center `[20, 0]`, zoom `2`) when nobody has one or the code is unknown
