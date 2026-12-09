# twg-install Specification

## Purpose

Work machines get the Atlassian Teamwork Graph CLI (`twg`) from Atlassian's own installer, outside
the brew freeze. Its upkeep helper keeps the login fresh and reports new versions, which
`twg upgrade` installs.

## Requirements

### Requirement: Work machines install twg with its official installer

On macOS, when the machine type is `work`, the install script SHALL offer to install `twg` with
Atlassian's official installer, behind its own confirmation, and SHALL skip without a prompt when
`twg` is already on `PATH`. The installer SHALL run with `~/.local/bin` already on the script's
`PATH`, so it never edits the chezmoi-managed `~/.zshrc`. A failed install SHALL be counted as an
error and SHALL NOT stop the script.

#### Scenario: Work machine without twg

- **WHEN** the install script runs on a `work` Mac where `twg` is not on `PATH` and the user
  confirms the twg step
- **THEN** the script runs `curl -fsSL --retry 2 https://teamwork-graph.atlassian.com/cli/install`
  piped to `bash`

#### Scenario: Work machine that already has twg

- **WHEN** the install script runs on a `work` Mac where `twg` is on `PATH`
- **THEN** the script reports twg as installed and neither prompts nor downloads anything

#### Scenario: Declined twg step

- **WHEN** the user declines the twg step
- **THEN** nothing is downloaded and the script continues to the next group

#### Scenario: Installer failure

- **WHEN** the twg installer exits non-zero
- **THEN** the script reports an error naming twg, counts it, and continues

#### Scenario: Installer leaves the shell profile alone

- **WHEN** the twg installer runs from the install script
- **THEN** `~/.local/bin` is already on the script's `PATH`, and `~/.zshrc` is unchanged afterwards

### Requirement: Only work machines get twg

The install script SHALL render the twg step only when the machine type is `work`. A render for
`personal`, or for a config without a machine type, SHALL contain no twg step, and the script
SHALL NOT remove a `twg` that is already installed on such a machine.

#### Scenario: Personal render

- **WHEN** the install script is rendered for machine type `personal`
- **THEN** it contains no twg installer step

#### Scenario: Config without a machine type

- **WHEN** the install script is rendered from a config that has no machine type
- **THEN** it contains no twg installer step and renders without error

### Requirement: twg stays outside the brew freeze

`twg` SHALL NOT appear in `BREW_PACKAGES`, `BREW_CLI_CASKS` or `BREW_VERSIONS`, and the script
SHALL NOT install the `teamwork-graph-cli` cask. `twg` upgrades with `twg upgrade`; its upkeep
helper reports new versions but installs none. Atlassian sets a minimum version for security fixes
that a pin would hold back.

#### Scenario: No brew entry names twg

- **WHEN** the install script is rendered for any machine type
- **THEN** no brew array, version row or pin names `twg` or `teamwork-graph-cli`
