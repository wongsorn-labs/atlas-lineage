## ADDED Requirements

### Requirement: Relationship Form Reads As A Sentence
The relationship form SHALL ask what the chosen person is to the person whose card is open, and SHALL save exactly what its summary sentence says.

#### Scenario: Adding a parent
- **WHEN** the user opens Ton's card, chooses Pom and picks "Parent"
- **THEN** the form shows "Pom is a parent of Ton" and saves a relationship with Pom as `personId`, Ton as `relatedPersonId` and `type` `parent`

#### Scenario: Choosing a person
- **WHEN** the form is open
- **THEN** people are shown by photo or initials and nickname, and can be searched with the same matching as the top-bar search

#### Scenario: Family side
- **WHEN** the relationship is a parent or child
- **THEN** the family side defaults to the parent's gender (father paternal, mother maternal) and the user can change it
