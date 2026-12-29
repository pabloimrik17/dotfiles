# worktrunk-opencode-plugin Specification

## Purpose

Installs worktrunk's OpenCode plugin from the install script and refreshes it when the declared worktrunk version changes.

## Requirements

### Requirement: Install worktrunk OpenCode plugin

On macOS, after the brew packages and the frozen-package sync, the install script SHALL run `wt config plugins opencode install --yes` when both `wt` and `opencode` are on PATH. `wt` writes the plugin file, so it always matches the installed worktrunk; chezmoi SHALL NOT manage it. The install script embeds the `BREW_VERSIONS` block, so a change to the worktrunk row re-runs it and refreshes the plugin.

#### Scenario: Plugin installed

- **GIVEN** `wt` and `opencode` are on PATH
- **WHEN** the install script runs
- **THEN** `~/.config/opencode/plugins/worktrunk.ts` SHALL exist
- **AND** `wt config plugins opencode install --yes` run again SHALL report it already up to date

#### Scenario: OpenCode not installed

- **GIVEN** `opencode` is not on PATH
- **WHEN** the install script runs
- **THEN** it SHALL skip the plugin without failing

#### Scenario: OpenCode worktree created through worktrunk

- **GIVEN** the plugin is installed
- **WHEN** OpenCode creates a worktree for a session
- **THEN** worktrunk SHALL create it at the configured `worktree-path`
- **AND** `wt list` SHALL list it
