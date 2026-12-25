# field-encryption Specification

## Purpose
Protect sensitive person fields (`birthPlace`, `notes`, `photo`, and the custom-field `attributes` blob) at rest using AES-256-GCM, transparent to callers of the persons queries.

## Requirements

### Requirement: Encrypt Sensitive Person Fields At Rest
The system SHALL encrypt the `birthPlace`, `notes` and `photo` fields and the whole `attributes` blob (custom-field values, stored as one JSON string) of every person using AES-256-GCM before persisting them, and SHALL decrypt them on read.

#### Scenario: Encrypted storage format
- **WHEN** a person is created or updated with a non-empty `birthPlace`, `notes`, `photo`, or non-empty `attributes`
- **THEN** the system encrypts the value with AES-256-GCM using a random 16-byte IV, and stores it as a colon-delimited hex string in the form `iv:authTag:ciphertext`

#### Scenario: Decryption on read
- **WHEN** a person record with encrypted fields is read
- **THEN** the system decrypts the stored values using `ENCRYPTION_KEY` and returns the original plaintext, with `attributes` parsed back into an object

#### Scenario: Attributes are not readable in the database
- **WHEN** a person is saved with custom-field values
- **THEN** the `persons.attributes` column holds only the encrypted string, never the plaintext values

### Requirement: Null and Empty Values Bypass Encryption
The system SHALL store null and empty-string values for `birthPlace`/`notes` as SQL NULL without attempting encryption.

#### Scenario: Empty string stored as null
- **WHEN** a person is created or updated with `birthPlace` or `notes` set to `null` or `""`
- **THEN** the system stores SQL NULL for that column rather than an encrypted blob

### Requirement: Missing Encryption Key Fails Loudly
The system SHALL require the `ENCRYPTION_KEY` environment variable to be present whenever a person record is read or written, and SHALL fail rather than silently store or return plaintext.

#### Scenario: Key not configured
- **WHEN** `ENCRYPTION_KEY` is not set in the environment and a person query function is invoked
- **THEN** the system throws an error before performing the read or write

### Requirement: Decryption Failure Returns Null
The system SHALL treat a value that fails to decrypt (e.g. corrupted ciphertext or wrong key) as absent rather than raising an error to the caller.

#### Scenario: Corrupted ciphertext
- **WHEN** a stored `birthPlace` or `notes` value cannot be decrypted with the current `ENCRYPTION_KEY` (e.g. auth tag mismatch)
- **THEN** the system returns `null` for that field instead of throwing

### Requirement: Encrypt Job Title And Contact Channels
The system SHALL encrypt a person's job title and contact channels at rest in the same way as `birthPlace` and `attributes`, and SHALL store SQL NULL when they are empty.

#### Scenario: Not readable in the database
- **WHEN** a person is saved with a job title and contact channels
- **THEN** the `job_title` and `contact_channels` columns hold only encrypted strings
