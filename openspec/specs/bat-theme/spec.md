## Purpose

Configure the BAT_THEME environment variable to use Catppuccin Mocha for consistent syntax highlighting across bat and delta.

## Requirements

### Requirement: BAT_THEME environment variable

The `dot_zshrc.tmpl` SHALL export `BAT_THEME="Catppuccin Mocha"`. This sets the syntax highlighting theme for both `bat` and `delta` (which inherits bat's syntax engine).

#### Scenario: bat uses catppuccin theme

- **WHEN** the user runs `bat` on any file
- **THEN** syntax highlighting uses the Catppuccin Mocha color scheme

#### Scenario: delta inherits bat theme

- **WHEN** the user runs `git diff` (with delta as pager)
- **THEN** syntax highlighting uses the Catppuccin Mocha color scheme via BAT_THEME inheritance

#### Scenario: Theme name is exact

- **WHEN** inspecting the BAT_THEME export line
- **THEN** the value is exactly `Catppuccin Mocha` (case-sensitive, space-separated — matching bat's built-in theme name)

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
