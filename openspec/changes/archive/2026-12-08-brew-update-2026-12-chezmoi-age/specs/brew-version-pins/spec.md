# Spec Delta

## ADDED Requirements

### Requirement: chezmoi is frozen as a declared package

`BREW_PACKAGES` SHALL declare `chezmoi` and `BREW_VERSIONS` SHALL carry its row, on every machine
type. chezmoi runs every apply and decrypts the repo's encrypted files, so an undeclared chezmoi
would move whenever a host upgrades brew packages. The README still installs it by hand before the
first apply; the freeze takes over from there.

#### Scenario: chezmoi is pinned like any frozen package

- **WHEN** the install script runs on a host where `chezmoi` is installed and not pinned
- **THEN** the script pins it and records it in the freeze record

#### Scenario: chezmoi has exactly one version row

- **WHEN** `BREW_VERSIONS` is read for either machine type
- **THEN** it holds exactly one `chezmoi` row, in alphabetical position

#### Scenario: A fresh host keeps the chezmoi the bootstrap installed

- **WHEN** the install script runs on a fresh host where `brew install chezmoi` installed a version newer than its row
- **THEN** the script reports chezmoi as already installed, pins the installed version and reports the drift
- **AND** it neither fails nor downgrades chezmoi
