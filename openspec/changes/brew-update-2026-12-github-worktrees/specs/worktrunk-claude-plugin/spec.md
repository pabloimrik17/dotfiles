## ADDED Requirements

### Requirement: Plugin hooks run on the frozen worktrunk

The worktrunk Claude Code plugin SHALL come from the `max-sixty/worktrunk` marketplace and follow its `main` branch. The frozen worktrunk version SHALL provide every `wt` subcommand the plugin's hooks call. When the plugin calls a subcommand the frozen version lacks, the next brew cycle SHALL either upgrade worktrunk or pin the plugin to the frozen version's tag.

#### Scenario: Claude Code worktree created through worktrunk

- **GIVEN** the plugin is enabled
- **WHEN** the user runs `claude --worktree <name>` in a git repository
- **THEN** the session SHALL start in a worktree that worktrunk created at the configured `worktree-path`
- **AND** `wt list` SHALL list it

#### Scenario: Claude Code worktree removed through worktrunk

- **GIVEN** a session started with `claude --worktree <name>`
- **WHEN** Claude Code removes the worktree
- **THEN** worktrunk SHALL remove it and run the user config's pre-remove hooks

#### Scenario: Hook subcommand present

- **WHEN** `wt config plugins claude hook --help` is executed with the frozen worktrunk
- **THEN** it SHALL exit 0
