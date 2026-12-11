# Spec Delta

## MODIFIED Requirements

### Requirement: mole does not empty the Trash

`mole clean` empties `~/.Trash`, and this setup does not prevent it: no user whitelist is shipped or created here. The safeguard SHALL therefore be documentation: the manual SHALL state the behaviour wherever `mole clean` is described, and SHALL name the only opt-in, the Trash row of `mole clean --whitelist`. These hosts keep trashed items for 30 days, and mole's own destructive operations move files to the Trash.

#### Scenario: Trash survives a clean

- **WHEN** the user has ticked the Trash row in `mole clean --whitelist`, an opt-in this setup does not perform on their behalf
- **THEN** `mole clean` SHALL leave the Trash intact
- **AND** without that row `mole clean` SHALL empty `~/.Trash` outright, with no Finder confirmation

#### Scenario: Behaviour is documented if not suppressed

- **WHEN** the manual entry for `mole clean` is written
- **THEN** it SHALL state that the command empties the Trash, and SHALL point at the Trash row of `mole clean --whitelist` as the only way to exempt it
- **AND** it SHALL say that a whitelist file written by hand replaces mole's default protections, so the row is ticked in the TUI
- **AND** it SHALL NOT name an environment variable as an opt-out

#### Scenario: Retention policy stays coherent

- **WHEN** macOS is configured to retain trashed items for a fixed window
- **THEN** no chezmoi-managed tool invocation SHALL shorten that window as a side effect
