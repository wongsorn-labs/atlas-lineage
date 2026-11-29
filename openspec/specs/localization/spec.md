# localization Specification

## Purpose
Provide English/Thai UI translations with a persisted language preference.
## Requirements
### Requirement: English and Thai Translations
The system SHALL provide UI translations for English (`en`) and Thai (`th`) via `react-i18next`, loaded from static locale JSON files.

#### Scenario: Translation key resolves in active language
- **WHEN** a component renders text via the `t()` translation function
- **THEN** the string is resolved from `apps/web/src/i18n/locales/en.json` or `th.json` according to the active language

### Requirement: Persisted Language Preference
The system SHALL remember the user's selected language across sessions using `localStorage`.

#### Scenario: Language chosen previously
- **WHEN** the app initializes and `localStorage['lang']` holds a previously saved language code
- **THEN** i18next initializes with that language as the active `lng`

#### Scenario: No stored preference
- **WHEN** the app initializes and no `lang` value exists in `localStorage`
- **THEN** i18next defaults to English (`en`) as both the initial and fallback language

### Requirement: Every String Exists In Both Languages
The system SHALL define every user-visible string in both `en.json` and `th.json`, and SHALL NOT supply default text in `t()` calls, so a missing key is visible instead of silently showing the other language.

#### Scenario: A new screen is added
- **WHEN** a component renders text through `t('some.key')`
- **THEN** `some.key` exists in both locale files, and switching the language changes the text with no leftover text from the other language

#### Scenario: Placeholders
- **WHEN** a string contains a variable such as a person's name
- **THEN** it uses an i18next placeholder like `{{name}}` in both languages rather than text assembled in the component
