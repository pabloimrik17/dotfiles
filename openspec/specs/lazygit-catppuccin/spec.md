# lazygit-catppuccin Specification

## Purpose

Configure lazygit to use the official Catppuccin Mocha blue theme via a chezmoi-managed config file.

## Requirements

### Requirement: lazygit renders with Catppuccin Mocha blue theme

A chezmoi-managed config file SHALL exist at `dot_config/lazygit/config.yml` deploying to `~/.config/lazygit/config.yml` (macOS: `~/Library/Application Support/lazygit/config.yml` is also valid, but `~/.config/lazygit/` is the XDG standard path). The file SHALL contain the official Catppuccin Mocha blue theme under `gui`, with the values of the scenario "The theme values".

#### Scenario: lazygit launched

- **WHEN** user runs `lazygit`
- **THEN** all borders, selections, text, and highlights render with Catppuccin Mocha blue accent colors

#### Scenario: config file deployed by chezmoi

- **WHEN** `chezmoi apply` is run
- **THEN** `~/.config/lazygit/config.yml` is created/updated with the theme configuration

#### Scenario: Starting lazygit leaves the managed file unchanged

- **WHEN** lazygit ≥0.66 starts with the managed config
- **AND** `chezmoi status` is run afterwards
- **THEN** the lazygit config file SHALL be unmodified and commit authors render in Lavender

#### Scenario: The theme values

- **WHEN** the config file is read
- **THEN** `gui.theme` sets:
    - `activeBorderColor`: `#89b4fa` bold (Blue)
    - `inactiveBorderColor`: `#a6adc8` (Subtext0)
    - `searchingActiveBorderColor`: `#f9e2af` (Yellow)
    - `optionsTextColor`: `#89b4fa` (Blue)
    - `selectedLineBgColor`: `#313244` (Surface0)
    - `inactiveViewSelectedLineBgColor`: `#6c7086` (Overlay0)
    - `cherryPickedCommitFgColor`: `#89b4fa` (Blue)
    - `cherryPickedCommitBgColor`: `#45475a` (Surface1)
    - `markedBaseCommitFgColor`: `#89b4fa` (Blue)
    - `markedBaseCommitBgColor`: `#f9e2af` (Yellow)
    - `unstagedChangesColor`: `#f38ba8` (Red)
    - `defaultFgColor`: `#cdd6f4` (Text)
- **AND** `gui.theme.authorColors` sets:
    - `*`: `#b4befe` (Lavender)

### Requirement: lazygit does not prompt for updates

The config SHALL set `update.method: never`. brew and the `BREW_VERSIONS` freeze choose lazygit's
version, so lazygit SHALL NOT open its update menu at startup. lazygit ≥0.67 still checks for new
releases and may show a note in the corner; no setting turns the check off for release builds.

#### Scenario: No update menu at startup

- **WHEN** lazygit starts while a release newer than the installed one exists
- **THEN** no update menu or prompt opens, and lazygit goes straight to its normal view

#### Scenario: Frozen version is not upgraded from lazygit

- **WHEN** the user works in lazygit for a whole session
- **THEN** lazygit runs no `brew upgrade` and the installed version stays the frozen one
