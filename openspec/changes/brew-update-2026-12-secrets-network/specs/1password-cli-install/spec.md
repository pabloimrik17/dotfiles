# Spec Delta

## MODIFIED Requirements

### Requirement: op is a frozen Homebrew cask installed with the brew packages group

The macOS branch SHALL install `op` as the cask `1password-cli` (declared in `BREW_CLI_CASKS`) when the user accepts the brew packages group, counting it in that group's pending tally. It SHALL count as installed only when `brew list --cask 1password-cli` succeeds. `BREW_VERSIONS` SHALL declare one `1password-cli` row holding the reference version; this spec does not name the number. The freeze SHALL pin it as a cask.

#### Scenario: Fresh macOS host installs and pins op

- **WHEN** the install script runs on a macOS host without the `1password-cli` cask and the user
  accepts the brew packages group
- **THEN** the script runs `brew install --cask 1password-cli` and pins the cask in the same run
- **AND** `command -v op` resolves under `$(brew --prefix)/bin`

#### Scenario: An installed cask is not reinstalled

- **WHEN** the pre-scan runs on a host where `brew list --cask 1password-cli` succeeds
- **THEN** it counts `1password-cli` as installed and installs nothing for it

#### Scenario: An op outside Homebrew does not count as installed

- **WHEN** `op` is on `PATH` from 1Password's own installer and the `1password-cli` cask is absent
- **THEN** the pre-scan counts `1password-cli` as pending

#### Scenario: The version table declares the cask once

- **WHEN** `BREW_VERSIONS` is read
- **THEN** it holds exactly one `1password-cli` row, with a version, in alphabetical position

#### Scenario: op is not a hold

- **WHEN** `BREW_HOLDS` is read
- **THEN** it has no `1password-cli` or `op` entry

## ADDED Requirements

### Requirement: The op guidance covers the macOS 27 Files & Folders permission

The `op` guidance SHALL tell the user that on macOS 27, if `op` reports no accounts while the app integration is on, they turn on the setting that starts with "Data shared by 1Password" for their terminal under System Settings → Privacy & Security → Files & Folders.

#### Scenario: macOS 27 guidance names the Files & Folders permission

- **WHEN** the install script prints its `op` guidance
- **THEN** it names macOS 27, Privacy & Security → Files & Folders and "Data shared by 1Password"
