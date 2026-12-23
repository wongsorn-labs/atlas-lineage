## ADDED Requirements

### Requirement: Family Chart Is Readable When It Opens
The system SHALL place in the family chart only people who have a relationship with someone else in the tree, SHALL end each line at the person it belongs to, and SHALL open the chart fitted to the screen.

#### Scenario: People with no relationship
- **WHEN** some people have no relationship with anyone in the tree
- **THEN** they are listed in a strip below the chart with a count, not in the first generation, and choosing one opens their card

#### Scenario: Nobody is linked
- **WHEN** no two people in the tree have a relationship
- **THEN** the chart area says how to start one, and everyone is in the strip

#### Scenario: Line to a child on a couple's card
- **WHEN** a child shares a card with their partner
- **THEN** the line from the child's parents ends at the child, not at the middle of the card

#### Scenario: Neighbouring families
- **WHEN** the horizontal lines of two families in the same gap between generations would overlap
- **THEN** they are drawn at different heights

#### Scenario: Opening and fitting
- **WHEN** the chart opens
- **THEN** it is centred and sized to the screen without making names too small to read, scrolled to the person whose card is open if it does not all fit, and a button shows the whole chart
