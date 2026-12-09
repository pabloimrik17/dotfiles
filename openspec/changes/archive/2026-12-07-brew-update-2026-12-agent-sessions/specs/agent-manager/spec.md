## REMOVED Requirements

### Requirement: AoE config sets deliberate knobs for power use

**Reason**: The list named `agent_status_hooks = true` and `confirm_delete = true`, which equal aoe 1.26's defaults and are no longer managed. Replaced by "AoE config manages only values that differ from AoE's defaults".

**Migration**: None on the hosts: the live values stay as they are. The replacement requirement keeps every other knob.

### Requirement: AoE tmux mouse mode is deterministic

**Reason**: `[tmux].mouse = "auto"` is aoe's default, and tmux 3.8 turns the mouse on by default, so neither side needs a managed line. Replaced by "AoE leaves the tmux mouse option to tmux".

**Migration**: None: the live `mouse = "auto"` stays in each host's config.

## ADDED Requirements

### Requirement: AoE config manages only values that differ from AoE's defaults

The chezmoi merge for the AoE config SHALL manage a key only when its value differs from the default of the frozen aoe version, or when a host's live file must be corrected. It SHALL manage `session.default_tool`, `acp.rate_limit_auto_resume`, `worktree.init_submodules`, `tmux.status_bar`, `updates.update_check_mode`, the `status_hooks` table and `sandbox.environment`. It SHALL NOT manage `session.agent_status_hooks`, `session.confirm_delete`, `theme.color_mode` or `tmux.mouse`.

#### Scenario: Non-default knobs are rendered

- **WHEN** the config file is rendered by chezmoi from an empty live file
- **THEN** it contains `default_tool = "claude"` under `[session]`, `rate_limit_auto_resume = true` under `[acp]`, `init_submodules = false` under `[worktree]`, `status_bar = "disabled"` under `[tmux]` and `update_check_mode = "off"` under `[updates]`

#### Scenario: status_hooks use terminal-notifier

- **WHEN** the config file is rendered by chezmoi
- **THEN** `[status_hooks]` has `enabled = true`, and `on_waiting`, `on_idle` and `on_error` each invoke the `terminal-notifier` binary

#### Scenario: Environment passthrough includes Claude variables

- **WHEN** the config file is rendered by chezmoi
- **THEN** `[sandbox].environment` names `CLAUDE_CONFIG_DIR`, `EDITOR`, `TERM`, `COLORTERM` and `NVM_DIR`

#### Scenario: Default-valued keys are not rendered

- **WHEN** the config file is rendered by chezmoi from an empty live file
- **THEN** it contains none of `agent_status_hooks`, `confirm_delete`, `color_mode` and `[tmux].mouse`

#### Scenario: A live value of an unmanaged key survives

- **GIVEN** the live file holds `confirm_delete = false` under `[session]`
- **WHEN** `chezmoi apply` runs
- **THEN** the file still holds `confirm_delete = false`

#### Scenario: AoE reports no unknown key

- **WHEN** `aoe list --json` runs after `chezmoi apply`
- **THEN** stderr carries no "Unrecognized keys in global config" warning

### Requirement: AoE leaves the tmux mouse option to tmux

AoE SHALL NOT assert a mouse value of its own in the sessions it creates, so the global tmux `mouse` option decides. The managed config SHALL NOT set `[tmux].mouse`; a host whose live file sets it to `"enabled"` or `"disabled"` is out of this requirement until the owner resets it.

#### Scenario: A new session resolves the mouse to on

- **GIVEN** the live config holds `[tmux].mouse = "auto"` or no such key
- **WHEN** a new aoe session is created on tmux 3.8
- **THEN** the session resolves `mouse` to `on`

#### Scenario: Clicking a pane selects it

- **WHEN** the user clicks a pane in an aoe session
- **THEN** that pane becomes the active pane

#### Scenario: Wheel scrolls the pane, not the agent

- **WHEN** the user scrolls the wheel over an aoe pane running an agent that is neither in alternate-screen nor requesting mouse reporting
- **THEN** the pane enters copy-mode and scrolls its own scrollback

### Requirement: AoE telemetry is off

The managed config SHALL set `[telemetry].enabled = false`. The value equals aoe's default; it is managed because the live files hold `true`.

#### Scenario: Telemetry disabled after apply

- **GIVEN** the live file holds `enabled = true` under `[telemetry]`
- **WHEN** `chezmoi apply` runs
- **THEN** the file holds `enabled = false` under `[telemetry]`

### Requirement: AoE stops idle sessions after four hours

The managed config SHALL set `[session].auto_stop_idle_secs = 14400`, so a terminal-view session that stays Idle for four hours with no tmux client attached is stopped and its tmux session freed. Sessions that are Waiting, Running or in Error are never stopped by this setting.

#### Scenario: Idle stop configured

- **WHEN** the config file is rendered by chezmoi
- **THEN** it contains `auto_stop_idle_secs = 14400` under `[session]`

#### Scenario: A stopped session resumes its conversation

- **GIVEN** a session AoE stopped for being idle
- **WHEN** the user starts it again
- **THEN** it resumes the same Claude Code conversation

### Requirement: A click on an AoE notification focuses the terminal

Every `terminal-notifier` invocation in the AoE `[status_hooks]` table SHALL pass `-activate com.mitchellh.ghostty`, so clicking the notification brings Ghostty to the front.

#### Scenario: Every notifying hook activates Ghostty

- **WHEN** the AoE config is rendered by chezmoi
- **THEN** `on_waiting`, `on_idle` and `on_error` each pass `-activate com.mitchellh.ghostty`

#### Scenario: Click brings the terminal forward

- **WHEN** the user clicks an AoE notification while another application is in front
- **THEN** Ghostty becomes the frontmost application

### Requirement: chezmoi apply warns when notifications are not authorized

On macOS, `chezmoi apply` SHALL run `terminal-notifier -diagnose` (version 3.0.0 or newer) once per pinned terminal-notifier version in `BREW_VERSIONS`; AoE discards its hooks' output. Exit status 3 SHALL print a warning that names System Settings > Notifications; any other failure SHALL print one line with the status. The check SHALL NOT fail the apply.

#### Scenario: Denied permission is reported

- **GIVEN** macOS denies notifications to terminal-notifier
- **WHEN** `chezmoi apply` runs the check (first apply, or the pinned version changed)
- **THEN** it prints a warning that names System Settings > Notifications
- **AND** the apply exits 0

#### Scenario: Authorized host is silent

- **GIVEN** `terminal-notifier -diagnose` exits 0
- **WHEN** `chezmoi apply` runs the check
- **THEN** the check prints nothing

#### Scenario: The check runs again only for a new pinned version

- **GIVEN** the check has run for the pinned terminal-notifier version
- **WHEN** `chezmoi status` runs, before and after another `chezmoi apply`
- **THEN** it lists no script for the check
- **AND** after the `BREW_VERSIONS` row for terminal-notifier changes, it lists the check as a script to run

#### Scenario: Old or missing terminal-notifier is skipped

- **GIVEN** `terminal-notifier` is absent or reports a version below 3.0.0
- **WHEN** `chezmoi apply` runs
- **THEN** the check prints nothing and does not run `-diagnose`

## MODIFIED Requirements

### Requirement: AoE uses a Catppuccin Mocha theme

The AoE config SHALL set `[theme].name = "catppuccin-mocha"`, a chezmoi-managed custom theme at `dot_config/private_agent-of-empires/themes/catppuccin-mocha.toml`. `color_mode` is left at AoE's default and is not managed. The theme SHALL define `unread = "#94e2d5"` (teal) and `favorite = "#f9e2af"` (yellow, the favourites star of aoe 1.19); omitted, both fall back to the accent blue. It SHALL define every role the frozen aoe version reads and no other key.

#### Scenario: Custom Mocha theme referenced

- **WHEN** the AoE config is rendered by chezmoi
- **THEN** `[theme].name = "catppuccin-mocha"` and a chezmoi-managed `themes/catppuccin-mocha.toml` exists

#### Scenario: Unread sessions visually distinct

- **WHEN** the theme file is rendered by chezmoi
- **THEN** it contains `unread = "#94e2d5"`

#### Scenario: Favourite star has its own colour

- **WHEN** the theme file is rendered by chezmoi
- **THEN** it contains `favorite = "#f9e2af"`

#### Scenario: Theme matches the frozen version's roles

- **WHEN** the roles of `aoe theme export` on the frozen aoe version are compared with the keys of the theme file
- **THEN** no role is missing from the file and the file has no key the export lacks

### Requirement: AoE plays state-transition sounds

The AoE config `[sound]` table SHALL enable state-transition audio, with one fixed sound file for the waiting transition and a different one for the error transition, each named with its extension. The start, running and idle transitions SHALL be silent. Without fixed files aoe plays a random one on every transition. Sound assets installed by `aoe sounds install` live outside chezmoi and SHALL be excluded via `.chezmoiignore`.

#### Scenario: Sound enabled in config

- **WHEN** the AoE config is rendered by chezmoi
- **THEN** `[sound]` has `enabled = true`

#### Scenario: Waiting and error have fixed, different sounds

- **WHEN** the AoE config is rendered by chezmoi
- **THEN** `[sound]` has `on_waiting` and `on_error` set to two different file names that end in an audio extension
- **AND** both files exist in `~/.config/agent-of-empires/sounds/` after `aoe sounds install`

#### Scenario: Other transitions are silent

- **WHEN** the AoE config is rendered by chezmoi
- **THEN** `[sound]` has `server_start_enabled`, `server_running_enabled` and `server_idle_enabled` set to `false`

### Requirement: AoE trash retention is pinned to 10 days

A discarded AoE session stays in the trash, transcript and worktree included, until retention expires. That window SHALL be a dotfiles-managed knob pinned to ten days, written as `trash_retention_minutes = 14400`, not inherited from AoE's default (`43200`). `chezmoi apply` SHALL restore it when AoE rewrites it. The managed config SHALL NOT set `trash_retention_days`, which aoe 1.18 removed.

#### Scenario: Retention pinned in the managed config

- **WHEN** chezmoi materializes `~/.config/agent-of-empires/config.toml`
- **THEN** the file contains `trash_retention_minutes = 14400` under the `[session]` table
- **AND** the merge adds no `trash_retention_days` key

#### Scenario: AoE resolves the value as a user value

- **WHEN** the user runs `aoe settings explain session.trash_retention_minutes` after `chezmoi apply`
- **THEN** the resolved value is `14400`
- **AND** the `source` is `user value`, not `schema default`

#### Scenario: Retention survives AoE runtime writeback

- **WHEN** AoE rewrites the config at runtime and `chezmoi apply` runs afterwards
- **THEN** `trash_retention_minutes` is back to `14400` if AoE had altered it
- **AND** the other tables written by AoE are preserved intact

### Requirement: AoE notifications replace rather than accumulate

Every `terminal-notifier` invocation in the AoE `[status_hooks]` table SHALL pass a group identifier,
so a new notification for a session replaces that session's previous one instead of stacking beside
it. Without a group identifier each state transition leaves a separate notification behind, and AoE
supervises a fleet of sessions, so the pile grows with every transition.

The group identifier SHALL be the per-session id AoE exports to hooks (`$AOE_SESSION_ID`), not the
session title, which AoE does not require to be unique, so a transition in one session does not
replace the notification for a different session.

On `terminal-notifier` 3.x the group identifier is the notification's request identifier: a new
post removes the delivered notification with the same identifier, and a post without one never
replaces anything.

#### Scenario: Every notifying hook passes a group

- **WHEN** the AoE config is rendered by chezmoi
- **THEN** each `[status_hooks]` command that invokes `terminal-notifier` passes a group identifier

#### Scenario: A session's notifications replace each other

- **WHEN** one AoE session transitions state twice
- **THEN** the second notification replaces the first rather than appearing alongside it

#### Scenario: Different sessions do not collide

- **WHEN** two AoE sessions, even two with the same title, transition state
- **THEN** each session's notification is independent, so neither replaces the other
