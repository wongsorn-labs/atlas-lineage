# landing-page Specification

## Purpose
Present the app to people who are not signed in, with a working example made of invented people, and give them the way to sign in.

## Requirements

### Requirement: Public Home Page
The system SHALL show anyone who is not signed in a home page that presents what the app does and lets them sign in, in place of a bare sign-in form.

#### Scenario: Visitor opens the app
- **WHEN** someone with no session opens `/`
- **THEN** the home page shows with the enabled sign-in methods in its first section, without waiting for the session check to answer

#### Scenario: Browser that was signed in
- **WHEN** a browser that was signed in on its last visit opens `/`
- **THEN** a loading screen shows until the session check answers, followed by the app, or by the home page if the session has ended

#### Scenario: Language and theme
- **WHEN** a visitor uses the language or theme button in the header
- **THEN** the whole page, its sample data included, changes, and the choice is kept for the app after they sign in

### Requirement: Home Page Shows The Real App On Made-Up People
The system SHALL demonstrate search and the five views with the app's own components on a built-in sample tree, and SHALL NOT show any real person's data or call the API for it.

#### Scenario: Searching from a clue
- **WHEN** a visitor picks a clue such as "Allergic to shrimp", or types in the search box
- **THEN** sample people who match under the app's search rules are listed, each with what matched

#### Scenario: Trying the views
- **WHEN** a visitor switches between hierarchy, chart, map, timeline and people
- **THEN** each view shows the sample tree as a viewer would see it, with nothing that changes data

#### Scenario: Map inside a scrolling page
- **WHEN** the map view is shown on the home page
- **THEN** it opens on Thailand and leaves the mouse wheel and one-finger drags to the page

### Requirement: Home Page Demonstrates Itself
The system SHALL let the home page's search and views demonstrate themselves once, SHALL hand them to the visitor the moment they are used, and SHALL keep the whole page still for devices that ask for reduced motion.

#### Scenario: Search and views play
- **WHEN** the search or the views are on screen and nobody has used them
- **THEN** the search types its way through the clues, and the views change in turn except the map, whose tiles load only when a visitor opens it, and each stops after one round

#### Scenario: Visitor takes over
- **WHEN** a visitor touches, clicks or focuses the search or the views
- **THEN** that part stops playing, and a button beside it plays it again or pauses it

#### Scenario: Reduced motion
- **WHEN** the device asks for reduced motion
- **THEN** nothing on the page moves by itself, there are no playback buttons, and everything can still be used
