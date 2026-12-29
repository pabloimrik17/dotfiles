# agent-manager Specification

## Purpose

Install and integrate the Agent of Empires (`aoe`) agent manager via the dotfiles' brew groups, ship a deliberate chezmoi-managed AoE config at `~/.config/agent-of-empires/config.toml`, and guarantee `aoe` is only ever launched on demand by the user (never automatically), since it opens an interactive TUI.

## Requirements

### Requirement: aoe binary is installed via the brew packages group

The install script `run_onchange_install-packages.sh.tmpl` SHALL include `aoe` in the `BREW_PACKAGES` array under the `{{ if eq .chezmoi.os "darwin" }}` branch. `aoe` SHALL be installed from `homebrew-core` (no `BREW_TAPS` entry required) using the same idempotency check applied to every other CLI in the array (`command -v aoe` → skip).

#### Scenario: aoe listed in BREW_PACKAGES

- **WHEN** the install script is loaded on a macOS host
- **THEN** the `BREW_PACKAGES` array contains `aoe`

#### Scenario: aoe maps to its own binary name

- **WHEN** `pkg_bin "aoe"` is called
- **THEN** the function returns `aoe` (via the default identity mapping; no dedicated `case` arm exists)

#### Scenario: Fresh install on macOS

- **WHEN** the brew packages group runs on a host where `command -v aoe` fails AND the user confirms the group prompt
- **THEN** `brew install aoe` is executed and `aoe` becomes available on PATH

#### Scenario: Idempotent re-run

- **WHEN** the brew packages group runs on a host where `command -v aoe` already succeeds
- **THEN** the script logs `aoe — already installed, skipping` and does NOT invoke `brew install aoe`

#### Scenario: Installation failure is non-fatal

- **WHEN** `brew install aoe` fails (e.g., formula unavailable, network error)
- **THEN** the script increments the error counter, logs `Failed to install aoe`, and continues with the remaining packages in `BREW_PACKAGES`

### Requirement: aoe is listed in the closing summary

The install script's final `info` line that enumerates installed CLI tools (printed under the macOS branch) SHALL include `aoe` after `mole` in the comma-separated CLI tools list.

#### Scenario: macOS summary mentions aoe

- **WHEN** the macOS branch of the install script completes successfully
- **THEN** the closing `info "Installation complete!"` block's `CLI tools:` line includes the token `aoe`

### Requirement: Non-macOS branch lists aoe in manual instructions

The `{{ else -}}` (non-macOS) branch of the install script SHALL include `aoe` in the comma-separated CLI tools enumeration printed for manual installation. `aoe` SHALL be installed via `cargo install aoe` (or distro package manager) on non-macOS systems per upstream guidance.

#### Scenario: Linux manual instructions include aoe

- **WHEN** the install script runs on a non-macOS system
- **THEN** the printed `CLI tools:` line lists `aoe` alongside the other portable CLI tools

#### Scenario: Linux closing summary lists aoe

- **WHEN** the non-macOS branch of the install script completes
- **THEN** the closing `info "Installation complete!"` block's `CLI tools:` line includes `aoe`

### Requirement: AoE interactive startup remains user-initiated

The dotfiles SHALL NOT open the interactive AoE TUI from chezmoi install/apply scripts, git hooks, shell startup or other unattended entry points. An explicit user action SHALL remain necessary to open that TUI. User-triggered gh-dash shortcuts SHALL be allowed to invoke AoE's non-interactive group, session registration, inspection and lifecycle commands through the shared integration, returning control without opening or attaching to the TUI.

#### Scenario: No automated aoe invocation

- **WHEN** chezmoi scripts, git hooks or shell startup run
- **THEN** they do not open or attach to the AoE TUI

#### Scenario: Explicit shortcut manages sessions

- **WHEN** the user presses `f` or `F` in gh-dash
- **THEN** the integration can inspect groups and sessions, register or reuse the PR session and perform the requested background lifecycle operation
- **AND** it does not open or attach to the AoE TUI

#### Scenario: User opens AoE

- **WHEN** the user explicitly launches `aoe`
- **THEN** the interactive TUI opens normally

### Requirement: AoE launches claude under the project Node version

AoE-launched claude sessions SHALL pick up the project's Node version through the `claude-node-launch` shim. AoE SHALL invoke `claude` such that the PATH shim intercepts it — either by preserving the shim's PATH ordering inside the sandbox, or via an agent-command override pointing at the shim if AoE supports one.

#### Scenario: AoE-launched claude uses the project Node

- **WHEN** a worktree pinned to a non-default Node version (via `.nvmrc`) is launched as an AoE session
- **THEN** the claude process started by AoE, and its subprocesses, resolve the project's pinned Node version rather than the nvm default

### Requirement: The AoE sandbox passes NVM_DIR through

Because AoE runs the agent in a sandbox with an environment passthrough allowlist (not the user's interactive shell), the AoE config managed by chezmoi SHALL include `NVM_DIR` in its sandbox `environment` passthrough so the `claude-node-launch` shim can resolve the version from the filesystem (`$NVM_DIR/versions/node/`) without needing the `nvm` shell function.

#### Scenario: NVM_DIR is in the AoE sandbox environment passthrough

- **WHEN** the AoE `config.toml` is rendered by chezmoi
- **THEN** the sandbox `environment` passthrough list names `NVM_DIR` (in addition to the existing `CLAUDE_CONFIG_DIR`, `EDITOR`, `TERM`, `COLORTERM`)

### Requirement: AoE forces tmux clipboard passthrough

The AoE config (`~/.config/agent-of-empires/config.toml`, chezmoi-managed) SHALL set `[tmux].clipboard = "enabled"` so AoE applies `set-clipboard on` and `allow-passthrough on` to its tmux sessions, letting OSC 52 clipboard writes from wrapped agents reach the terminal. The default `"auto"` is a no-op when a user-owned `~/.tmux.conf` exists.

#### Scenario: Clipboard passthrough enabled

- **WHEN** the AoE config is rendered by chezmoi
- **THEN** it contains `clipboard = "enabled"` under a `[tmux]` table

### Requirement: AoE notifies on session error

The AoE config `[status_hooks]` table SHALL include an `on_error` command that invokes `terminal-notifier` with a distinct sound, so an errored/crashed session is notified differently from `on_waiting` and `on_idle`.

#### Scenario: on_error hook present

- **WHEN** the AoE config is rendered by chezmoi
- **THEN** `[status_hooks]` contains an `on_error` key whose value invokes `terminal-notifier`

### Requirement: The AoE error sound is verifiably different

The distinctness of the error notification SHALL be verifiable, not merely asserted. The previous scenario checked only that an `on_error` key exists and mentions `terminal-notifier`, which passes unchanged if both hooks collapse to the same sound or to the default tone — the requirement could be violated without any scenario noticing.

#### Scenario: Error and waiting sounds are different

- **WHEN** the AoE config is rendered by chezmoi
- **THEN** the sound named by `on_error` differs from the sound named by `on_waiting`, and neither
  omits its sound argument

### Requirement: AoE config preserves runtime writeback under chezmoi

The chezmoi management of `~/.config/agent-of-empires/config.toml` SHALL preserve AoE's runtime writeback tables (`[web]`, `[logging]`, and default-expanded keys) rather than clobbering them on `chezmoi apply`, while still enforcing the deliberately-managed keys (`[theme]`, `[session]`, `[acp]`, `[worktree]`, `[tmux]`, `[updates]`, `[status_hooks]`, `[sandbox]`, `[sound]`, `[tools.lazygit]`, `[tools.tuicr]`). The chezmoi target file SHALL remain mode `0600`.

#### Scenario: Apply does not drop AoE runtime state

- **WHEN** AoE has written runtime tables (for example `[web]`) into the live config and the user runs `chezmoi apply`
- **THEN** those runtime tables remain present in `~/.config/agent-of-empires/config.toml`
- **AND** the deliberately-managed keys reflect the chezmoi-managed values

#### Scenario: Re-apply is quiet (no churn)

- **WHEN** the deliberately-managed keys already hold the chezmoi-managed values and `chezmoi apply` / `chezmoi diff` runs again (including after AoE has only rewritten its own runtime tables)
- **THEN** the management reproduces the on-disk file with no formatting churn and `chezmoi diff` reports no changes to any non-managed table

#### Scenario: Managed config stays private

- **WHEN** chezmoi materializes the config
- **THEN** `~/.config/agent-of-empires/config.toml` has permissions `0600` or stricter

### Requirement: AoE session state is not managed

chezmoi SHALL neither create, modify nor remove AoE's `state.toml`. Two corrections to the previous wording. `[cockpit]` no longer exists — AoE renamed it to `[acp]` in 1.11.0, which is before this repo's baseline, so the table named in the old requirement has been absent for three releases while `[acp]` was already being managed. And `[app_state]` is no longer part of `config.toml` at all: AoE 1.13.0 moved it to a sibling `state.toml`, which is unmanaged and left alone.

#### Scenario: Session state file is not managed

- **WHEN** AoE maintains `state.toml` alongside the config
- **THEN** chezmoi SHALL neither create, modify nor remove that file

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

### Requirement: AoE exposes a lazygit tool-session hotkey

The AoE config SHALL define a `[tools.lazygit]` tool-session bound to `Alt+g` (lazygit is already installed), giving an in-AoE git UI scoped to the session worktree. The hotkey SHALL NOT collide with existing ghostty, tmux, or AoE built-in bindings.

#### Scenario: lazygit tool-session defined

- **WHEN** the AoE config is rendered by chezmoi
- **THEN** `[tools.lazygit]` has `command = "lazygit"` and `hotkey = "Alt+g"`

### Requirement: AoE configuration is chezmoi-managed at `~/.config/agent-of-empires/config.toml`

The dotfiles source tree SHALL contain `dot_config/private_agent-of-empires/modify_private_config.toml`, which targets `~/.config/agent-of-empires/config.toml` (AoE ≥1.10.1 reads `$XDG_CONFIG_HOME/agent-of-empires/` on macOS when that directory exists, preferring it over the legacy `~/.agent-of-empires/`). The file SHALL be applied unconditionally on `chezmoi apply` (no per-host gating).

#### Scenario: Config file present after chezmoi apply

- **WHEN** the user runs `chezmoi apply` on any supported host
- **THEN** `~/.config/agent-of-empires/config.toml` SHALL exist and be readable by the current user

#### Scenario: Config file is private (chezmoi `private_` attribute)

- **WHEN** `chezmoi apply` materializes the file
- **THEN** the resulting `~/.config/agent-of-empires/config.toml` SHALL have permissions `0600` or stricter

#### Scenario: AoE reads the managed file

- **WHEN** the user runs `aoe settings explain <key>` for a `MANAGED` key whose value differs from AoE's schema default
- **THEN** AoE reports the dotfiles value with `source: user value`, confirming the managed path is the one it reads
- **AND** for a `MANAGED` key whose value matches the schema default, AoE reports `source: schema default`, which does not by itself mean the managed file is unread

### Requirement: The legacy AoE directory is gone after migration

No `~/.agent-of-empires/` directory SHALL remain after migration (its presence alongside the XDG dir would strand legacy state).

#### Scenario: Legacy dir absent after migration

- **WHEN** the migration has run on a host that previously used `~/.agent-of-empires/`
- **THEN** `~/.agent-of-empires/` no longer exists and aoe reads (and writes runtime state to) `~/.config/agent-of-empires/`

### Requirement: AoE XDG config path is verified at first install

The implementation tasks SHALL include a manual verification step confirming AoE reads from `~/.config/agent-of-empires/config.toml` on macOS (AoE ≥1.10.1 prefers `$XDG_CONFIG_HOME/agent-of-empires/` when the directory exists; the legacy `~/.agent-of-empires/` is only used when no XDG dir exists). If verification reveals different precedence, the chezmoi target SHALL be relocated accordingly and this spec SHALL be updated via a follow-up delta.

#### Scenario: Verified path is `~/.config/agent-of-empires/`

- **WHEN** the user launches `aoe` on a host where `~/.config/agent-of-empires/` exists and `~/.agent-of-empires/` does not
- **THEN** AoE reads and writes `~/.config/agent-of-empires/config.toml`
- **AND** no change to the chezmoi target is required

#### Scenario: Verified path differs from documented expectation

- **WHEN** verification reveals AoE actually reads from a different path
- **THEN** the chezmoi source path is moved accordingly AND a follow-up change updates this spec to reference the verified path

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

### Requirement: The config merge runs isolated from the invoking directory

The mechanism that merges managed keys into the AoE config SHALL resolve its own runtime dependencies without reference to any project rooted at the current working directory. `chezmoi apply` inherits the directory it was invoked from. The missing isolation is a pre-existing defect, not a consequence of any version in this upgrade.

#### Scenario: Apply from inside an unrelated project

- **WHEN** `chezmoi apply` is run from a working directory belonging to another project
- **THEN** the managed AoE keys SHALL be applied to the config
- **AND** no files SHALL be created in that other project

#### Scenario: Merge failure is reported

- **WHEN** the merge engine fails for any reason
- **THEN** the merge SHALL exit non-zero with nothing on standard output instead of passing the live config through
- **AND** a diagnostic SHALL reach standard error rather than being suppressed

### Requirement: The config merge ignores projects around the invoking directory

The merge engine of the AoE config SHALL run isolated from any project around the invoking directory. Without isolation the merge engine walks upward looking for a project to attach to, with two observed consequences: from a directory whose project cannot be resolved, the merge exits non-zero without applying the managed keys; and from a directory whose project does resolve, the engine writes environment and lockfile artifacts into that unrelated repository.

#### Scenario: The surrounding project cannot be resolved

- **WHEN** `chezmoi apply` is run from a directory whose project cannot be resolved
- **THEN** the managed AoE keys SHALL still be applied

### Requirement: AoE notifications replace rather than accumulate

Every `terminal-notifier` invocation in the AoE `[status_hooks]` table SHALL pass a group identifier, so a new notification for a session replaces that session's previous one instead of stacking beside it. Without a group identifier each state transition leaves a separate notification behind, and AoE supervises a fleet of sessions, so the pile grows with every transition.

#### Scenario: Every notifying hook passes a group

- **WHEN** the AoE config is rendered by chezmoi
- **THEN** each `[status_hooks]` command that invokes `terminal-notifier` passes a group identifier

#### Scenario: A session's notifications replace each other

- **WHEN** one AoE session transitions state twice
- **THEN** the second notification replaces the first rather than appearing alongside it

### Requirement: The notification group is the AoE session id

The group identifier SHALL be the per-session id AoE exports to hooks (`$AOE_SESSION_ID`), not the session title, which AoE does not require to be unique, so a transition in one session does not replace the notification for a different session. On `terminal-notifier` 3.x the group identifier is the notification's request identifier: a new post removes the delivered notification with the same identifier, and a post without one never replaces anything.

#### Scenario: Different sessions do not collide

- **WHEN** two AoE sessions, even two with the same title, transition state
- **THEN** each session's notification is independent, so neither replaces the other

### Requirement: AoE exposes a tuicr tool-session in the picker

The AoE config SHALL define a `[tools.tuicr]` tool-session with `command = "tuicr"` and **no** `hotkey`, so tuicr appears in the `;` tool picker scoped to the selected session's worktree — the natural place to read a diff an agent just wrote. The `;` picker lists every configured tool, so a hotkey is not required for the tool to be reachable; omitting it also avoids claiming another `Alt+<key>` binding.

#### Scenario: tuicr tool-session defined

- **WHEN** the AoE config is rendered by chezmoi
- **THEN** `[tools.tuicr]` has `command = "tuicr"`
- **AND** `[tools.tuicr]` has no `hotkey` key

#### Scenario: tuicr reachable from the tool picker

- **WHEN** the user presses `;` in the AoE home view with a session selected
- **THEN** `tuicr` is listed alongside `lazygit`
- **AND** launching it opens tuicr scoped to that session's worktree

#### Scenario: No new Alt binding is claimed

- **WHEN** the AoE config is inspected for hotkey collisions against ghostty, tmux, and AoE built-ins
- **THEN** the tuicr tool-session contributes no binding to check

### Requirement: The tuicr tool-session runs bare tuicr

The `[tools.tuicr]` command SHALL be bare `tuicr`, not `tuicr -w`, matching `[tools.lazygit]`'s bare `lazygit`: tuicr's own selector already covers both the working tree and a commit range, so the config does not pre-commit to one.

#### Scenario: The command has no flags

- **WHEN** the AoE config is rendered by chezmoi
- **THEN** the `[tools.tuicr]` command is `tuicr`, without `-w`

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
