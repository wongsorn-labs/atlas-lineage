## ADDED Requirements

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
