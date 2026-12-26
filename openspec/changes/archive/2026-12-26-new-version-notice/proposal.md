# Tell users about new versions

## Why
An app left open never learned that a newer version was out, and nothing said what had changed.

## What Changes
- The open app checks for a new version every hour and whenever it is shown again, and offers an "Update" button instead of reloading by itself.
- After an update, a dialog lists what changed since the version last used. The user menu lists all versions.
- Each pull request writes its notes in `apps/web/src/releaseNotes.json`; the release script files them under the new version.

## Impact
- Capabilities: pwa-support. Web and release script only; the API is unchanged.
