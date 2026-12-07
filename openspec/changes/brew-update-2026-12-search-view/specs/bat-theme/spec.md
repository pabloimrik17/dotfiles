## ADDED Requirements

### Requirement: bat theme comes from bat itself

The Catppuccin Mocha theme SHALL be the one built into `bat` (present since 0.25). The install
script and `update-extra` SHALL NOT download a `Catppuccin Mocha.tmTheme` or run
`bat cache --build`, and the manual instructions printed for non-macOS hosts SHALL NOT include
those steps. Theme files a host owner adds under `bat`'s config directory are not managed and
SHALL be left in place.

#### Scenario: Theme available without custom assets

- **WHEN** `bat --no-custom-assets --list-themes` runs
- **THEN** the list includes `Catppuccin Mocha`

#### Scenario: Fresh install downloads no bat theme

- **WHEN** the install script runs on a host with no `bat` themes directory
- **THEN** it creates no `Catppuccin Mocha.tmTheme` and builds no `bat` cache

#### Scenario: A bat minor upgrade needs no cache rebuild

- **WHEN** `bat` is upgraded to a new minor version on a host with no custom themes or syntaxes
- **THEN** `bat` runs without a cache compatibility error
