# Capability: claude-hooks

## Purpose

Claude Code hook configuration managed by chezmoi — hook definitions in the settings template for session lifecycle events.

## Requirements

### Requirement: bd CLI is installed via brew

The brew packages list in `run_onchange_install-packages.sh.tmpl` SHALL include `beads` (the Homebrew formula that provides the `bd` CLI) so that the beads CLI is available on PATH for hooks to function. The `pkg_bin` mapping SHALL resolve `beads` to `bd` for the already-installed check.

`beads` is a frozen package (`brew-version-pins`): it is installed when absent and the freeze pins the installed version.

#### Scenario: Fresh machine setup

- **WHEN** `chezmoi apply` runs the install script and the user confirms the brew packages group
- **THEN** `bd` is installed via `brew install beads`
- **AND** the freeze pins `beads` in the same run

#### Scenario: Already installed

- **WHEN** the `bd` command is already available on the machine
- **THEN** the brew packages group skips `beads` installation and reports it as already installed

### Requirement: Beads context priming depends on the beads plugin

With the hand-written `bd prime` hooks removed, beads context priming is supplied solely by the `beads` plugin. The plugin SHALL therefore remain enabled for as long as no managed `bd prime` hook exists.

Disabling the plugin without restoring the hooks silently removes context priming. Worse, with the plugin absent the beads CLI's own setup command will write hooks directly into the chezmoi-managed settings file, producing drift that this repo otherwise works hard to avoid.

#### Scenario: Plugin remains enabled

- **WHEN** the managed settings contain no `bd prime` hook
- **THEN** the `beads` plugin SHALL be listed as enabled

#### Scenario: Removing the plugin restores the hooks

- **WHEN** a future change disables the `beads` plugin
- **THEN** that change SHALL restore explicit `SessionStart` and `PreCompact` `bd prime` hooks in the same change

#### Scenario: Priming still occurs after the duplicate is removed

- **WHEN** a Claude Code session starts in a directory containing `.beads/`
- **THEN** `bd prime` SHALL run exactly once

### Requirement: beads telemetry is opted out user-globally

The beads user-global config (`~/.config/bd/config.yaml`) SHALL be chezmoi-managed and SHALL set `metrics.disabled: true`. Keeping the plugin's `bd prime` hooks means `bd` runs on every SessionStart and PreCompact in every directory, and beads metrics default to on. `prime` is in beads' `firstRunNoticeSuppressedCommands`, so the consent banner never reaches a hook invocation — the collection would be silent. This repo opts out rather than accepting it.

#### Scenario: Metrics are disabled on a fresh machine

- **WHEN** `chezmoi apply` runs
- **THEN** `~/.config/bd/config.yaml` SHALL exist with `metrics.disabled: true`

### Requirement: The beads telemetry opt-out is user-global

The beads telemetry opt-out SHALL live in the user-global config rather than an environment variable, so it covers `bd` invocations that do not inherit a shell environment. beads resolves consent from the user-global config alone, so a project's `.beads/config.yaml` cannot re-enable it.

#### Scenario: A project tries to turn metrics on

- **WHEN** a project's `.beads/config.yaml` enables metrics
- **THEN** metrics stay disabled, because beads resolves consent from the user-global config alone

### Requirement: The managed beads config does not drift

The managed `~/.config/bd/config.yaml` SHALL also carry `metrics.endpoint`. `EnsureUserConfigDefaults()` writes back any missing key on the next `bd` run; with both keys present it returns without writing, so the chezmoi-managed file does not drift.

#### Scenario: Running bd does not drift the managed file

- **WHEN** any `bd` command runs after apply
- **THEN** `chezmoi diff` SHALL report no change to `~/.config/bd/config.yaml`

### Requirement: AoE owns its Claude Code hooks

The chezmoi-managed Claude Code settings SHALL NOT contain any Agent of Empires hook group. AoE installs and updates its own groups in `~/.claude/settings.json` when it launches a session, and `chezmoi apply` SHALL leave them as it finds them.

#### Scenario: The managed settings carry no AoE hook

- **WHEN** the settings are materialized by chezmoi from an empty live file
- **THEN** no hook command in the result contains `aoe-hooks`

#### Scenario: Re-apply after AoE writes is quiet

- **WHEN** AoE has installed its hooks into the live settings and `chezmoi diff` runs
- **THEN** no difference SHALL be reported in the AoE hook groups

#### Scenario: AoE's update survives an apply

- **GIVEN** aoe has rewritten its hook groups in the live settings after an upgrade
- **WHEN** `chezmoi apply` runs
- **THEN** the live AoE hook groups are byte-identical to what aoe wrote
