## MODIFIED Requirements

### Requirement: Service Worker Auto-Registration and Update
The system SHALL register a service worker on load, look for new versions while the app stays open, and let the user choose when the open page moves to a new version.

#### Scenario: Service worker registers on app start
- **WHEN** the production web app boots
- **THEN** it registers the Workbox-generated service worker immediately

#### Scenario: New version deployed
- **WHEN** a new build is deployed and the app is shown again, or an hour has passed since the last check
- **THEN** the new build is downloaded and a notice offers to update, without reloading the page or losing what is typed in a form

#### Scenario: Refreshing one of several open tabs
- **WHEN** a new build is ready and the user presses "Update" on the notice, or refreshes the page, while other tabs stay open
- **THEN** that tab opens on the new build, and the others offer the update

#### Scenario: Putting it off
- **WHEN** the user presses "Later"
- **THEN** the notice hides until the next hourly check

#### Scenario: First visit
- **WHEN** the service worker is installed for the first time
- **THEN** no notice is shown

## ADDED Requirements

### Requirement: What's New
The system SHALL tell a signed-in user, once after an update, what changed for them since the version they last used, in the language of the app.

#### Scenario: Opening the app after an update
- **WHEN** a signed-in user opens a version newer than the one last seen in this browser
- **THEN** a dialog lists the notes of every version in between, and does not open again once closed

#### Scenario: A new user
- **WHEN** a browser that was never signed in opens the app
- **THEN** the dialog is not shown, then or after signing in

#### Scenario: Release without notes
- **WHEN** a release changed nothing that users notice
- **THEN** it has no notes and no dialog is shown for it

#### Scenario: Looking back
- **WHEN** the user chooses "What's new" in the user menu
- **THEN** the notes of every version are listed, newest first
