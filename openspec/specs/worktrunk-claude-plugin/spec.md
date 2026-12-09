# Capability: worktrunk-claude-plugin

## Purpose

Enable the worktrunk Claude Code plugin in the managed Claude Code settings so it loads automatically.

## Requirements

### Requirement: Enable worktrunk Claude Code plugin

The Claude Code settings SHALL include `worktrunk@worktrunk` in the `enabledPlugins` object set to `true`.

#### Scenario: Settings applied

- **WHEN** chezmoi applies `dot_claude/modify_settings.json.tmpl`
- **THEN** the resulting `~/.claude/settings.json` SHALL contain `"worktrunk@worktrunk": true` in `enabledPlugins`

#### Scenario: Plugin loads without errors

- **WHEN** Claude Code starts with worktrunk installed
- **THEN** the worktrunk plugin SHALL load without startup errors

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
