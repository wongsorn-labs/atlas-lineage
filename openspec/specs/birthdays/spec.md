# birthdays Specification

## Purpose

Bring up the birthdays of the people a user knows before they pass: a list in the app, and reminders in the user's own calendar.

## Requirements

### Requirement: Upcoming Birthdays
The system SHALL list the next birthday of everyone the signed-in user can see, in all their Families and contacts, soonest first.

#### Scenario: Birthdays this week
- **WHEN** someone's birthday is today or in the next 6 days
- **THEN** the birthdays button in the top bar shows how many there are

#### Scenario: Opening the list
- **WHEN** the user opens the list
- **THEN** each row shows the person, the date, how many days away it is, their Family or that they are a contact, and the age they reach when the birth year is known, and choosing a row opens their card

#### Scenario: People left out
- **WHEN** a person has died, has no day or month of birth, or would be older than 120
- **THEN** they are not listed, and the list says how many people still lack a day and month of birth

#### Scenario: Born on 29 February
- **WHEN** the year is not a leap year
- **THEN** the birthday falls on 28 February

### Requirement: Private Calendar Link
The system SHALL let a signed-in user create one private link that calendar apps subscribe to for the same birthdays, and SHALL serve it without a session to whoever has it.

#### Scenario: Subscribing
- **WHEN** a calendar app reads the link
- **THEN** it gets an iCalendar file with an all-day event for each birthday from last month to the end of the second year ahead, and only names, birth years and ages reached

#### Scenario: Data changed
- **WHEN** a person is added, changed or removed, or the user loses access to them
- **THEN** the next read of the link reflects it

#### Scenario: Replacing or turning off the link
- **WHEN** the user replaces the link or turns it off
- **THEN** the old address answers 404

#### Scenario: The secret at rest
- **WHEN** a link is stored
- **THEN** the database holds only the hash of its secret and an encrypted copy

### Requirement: Reminder Time
The system SHALL put a reminder at 9:00 on the birthday in each event, and SHALL let the user add one 1, 3, 7 or 14 days before.

#### Scenario: Reminder ahead
- **WHEN** the user picks 3 days before
- **THEN** each event has a reminder at 9:00 three days before and one at 9:00 on the day

#### Scenario: App that ignores reminders
- **WHEN** the user has a calendar link
- **THEN** the dialog says that Google Calendar needs its own notification setting
