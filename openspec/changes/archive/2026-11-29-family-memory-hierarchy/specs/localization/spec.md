## ADDED Requirements

### Requirement: Every String Exists In Both Languages
The system SHALL define every user-visible string in both `en.json` and `th.json`, and SHALL NOT supply default text in `t()` calls, so a missing key is visible instead of silently showing the other language.

#### Scenario: A new screen is added
- **WHEN** a component renders text through `t('some.key')`
- **THEN** `some.key` exists in both locale files, and switching the language changes the text with no leftover text from the other language

#### Scenario: Placeholders
- **WHEN** a string contains a variable such as a person's name
- **THEN** it uses an i18next placeholder like `{{name}}` in both languages rather than text assembled in the component
