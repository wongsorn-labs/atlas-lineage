## Why

The user wants to keep how to reach each person: several phone numbers, emails and social accounts, and their job title. They also want to see a person's age.

## What Changes

- A person can have a job title and up to 30 contact channels, each with a type, a value and an optional label such as "work".
- The form has a "Work and contact" section. The card links a channel that can be opened: a call, a mail or a profile page.
- Search finds people by job title and contact details, and a phone number however it is spaced.
- The card shows the age, marked as approximate when only the birth year is known, or the age at death.
- Connected apps such as Claude can read and edit the job title and contact channels.

## Not Changing

- A restricted custom field stays the way to hide a value from viewers. Every member of a Family sees contact channels, as they do notes.

## Impact

- Migration `0016` adds two nullable text columns to `persons`, both encrypted. Apply it to production before the release.
