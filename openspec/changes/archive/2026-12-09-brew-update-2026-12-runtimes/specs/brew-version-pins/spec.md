# Spec Delta

## ADDED Requirements

### Requirement: mise is frozen as a declared package

`BREW_PACKAGES` SHALL declare `mise` and `BREW_VERSIONS` SHALL carry its row, on every machine type.
The git hooks run every pinned scanner through mise and CI installs the version of that row, so an
undeclared mise would move whenever a host upgrades brew packages.

#### Scenario: mise is pinned like any frozen package

- **WHEN** the install script runs on a host where `mise` is installed and not pinned
- **THEN** the script pins it and records it in the freeze record

#### Scenario: mise has exactly one version row

- **WHEN** `BREW_VERSIONS` is read for either machine type
- **THEN** it holds exactly one `mise` row, in alphabetical position
