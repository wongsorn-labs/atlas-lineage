## MODIFIED Requirements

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
