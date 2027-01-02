# Spec Delta

## ADDED Requirements

### Requirement: Each group shows its question before waiting

The script SHALL print each group's question, ending in `[Y/n]`, before it waits for the answer. The question MUST stay visible when the script's standard error is discarded.

#### Scenario: All six groups ask

- **WHEN** the script runs with a terminal
- **THEN** Finder, Dock, Trackpad, Keyboard, Hot corners and Misc each show their question with `[Y/n]` before their answer takes effect

### Requirement: A group without a terminal answers no

When the script cannot read an answer from a terminal, it SHALL warn for each group and treat the answer as no.

#### Scenario: Apply without a terminal

- **WHEN** the script runs with no terminal
- **THEN** each of the six groups warns that no terminal is available
- **AND** no setting is written and no service is restarted

### Requirement: Leftover terminal replies do not change the answer

The script SHALL ignore terminal escape sequences, such as background colour and cursor position replies, that reach the input before the typed answer.

#### Scenario: Replies before a no

- **WHEN** leftover terminal replies precede a typed `n`
- **THEN** the group is skipped

#### Scenario: Replies before a plain Enter

- **WHEN** leftover terminal replies precede an empty answer
- **THEN** the group is applied, as for an empty answer without them
