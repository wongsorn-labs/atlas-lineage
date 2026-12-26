# Birthday reminders through the user's calendar

## Why
The app knows people's birthdays but never brings one up. A reminder only helps where the user already looks, which is the calendar on their phone.

## What Changes
- A cake button in the top bar counts the birthdays of the next 7 days and opens a list of everyone's next birthday, across all Families and contacts.
- The user can create a private calendar link (iCalendar feed) that Apple, Google, Outlook and other calendar apps subscribe to. Events carry a reminder at 9:00 on the day and, if wanted, 1 to 14 days before.
- The link can be replaced or turned off.

## Decisions
- A subscribed link rather than Google sign-in with calendar access: it works in every calendar app and needs no extra Google permission.
- Each year is its own event, so the title can say the age.
- Calendar apps cannot sign in, so a 256-bit secret in the address is the only key. The database holds its hash, and an encrypted copy so the link can be shown again.

## Impact
- Capabilities: birthdays (new), navigation.
- Migration 0018 (`calendar_feeds`) must be applied to production before the release. The version before it ignores the table.
- Google ignores the reminder times in a subscribed calendar, so its users set a notification once in Google Calendar.
