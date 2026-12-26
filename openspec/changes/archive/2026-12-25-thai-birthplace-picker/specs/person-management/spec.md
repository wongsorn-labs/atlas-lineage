## REMOVED Requirements

### Requirement: Birthplace Pins Thai Provinces
**Reason**: Replaced by the picker, which also covers districts and subdistricts.
**Migration**: None; saved text keeps working.

## ADDED Requirements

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

