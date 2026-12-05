# Spec Delta

## ADDED Requirements

### Requirement: dolt is frozen as a declared package

`BREW_PACKAGES` SHALL declare `dolt` and `BREW_VERSIONS` SHALL carry its row, on every machine
type. bd serves the shared tracker through the brew `dolt` binary, so an undeclared dolt would move
whenever brew upgrades it as a dependency of `beads`.

#### Scenario: dolt is pinned like any frozen package

- **WHEN** the install script runs on a host where `dolt` is installed and not pinned
- **THEN** the script pins it and records it in the freeze record

#### Scenario: dolt has exactly one version row

- **WHEN** `BREW_VERSIONS` is read for either machine type
- **THEN** it holds exactly one `dolt` row, in alphabetical position

### Requirement: A frozen dolt does not check for newer releases

The interactive shell SHALL export `DOLT_DISABLE_VERSION_CHECKS=true`. A frozen dolt is behind the
newest release by design, and without the variable `dolt version` warns about each newer release,
which it looks up over the network once a week.

#### Scenario: dolt does not announce newer releases

- **WHEN** `dolt version` runs in an interactive shell on a host with a frozen dolt
- **THEN** it prints the installed version and no out-of-date warning

## REMOVED Requirements

### Requirement: beads is held at the last release whose schema matches the local databases

**Reason**: The exit condition is met. The shared store is at schema v66 and beads 1.3.4, the
version brew installs, tops out at migration 66.

**Migration**: Remove the `beads` entry from `BREW_HOLDS`. The next install script run releases the
hold and the freeze pins beads at its `BREW_VERSIONS` row. A later beads release that migrates the
schema is handled in the review of the cycle that adopts it, with a new hold if needed.
