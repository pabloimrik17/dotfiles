## ADDED Requirements

### Requirement: Daemon runs under launchd with autostart

The config SHALL set `daemon.enabled = true` and `daemon.autostart = true`. On macOS, atuin 18.24.2 or newer then installs the launchd agent `sh.atuin.daemon` in `~/Library/LaunchAgents` and an "atuin" Login Item the first time a command that needs the daemon runs, such as the history hook of an interactive shell; that agent is accepted and not managed by chezmoi. The daemon records history; Ctrl+R searches with atuin's default `fuzzy` mode, in SQLite.

#### Scenario: Launchd agent appears on the first command that needs the daemon

- **WHEN** an interactive shell with atuin 18.26 records a command on a Mac with the managed config, no `~/.atuin/config.toml` (atuin reads that file first) and no `sh.atuin.daemon` agent
- **THEN** `~/Library/LaunchAgents/sh.atuin.daemon.plist` exists and `launchctl print gui/$(id -u)/sh.atuin.daemon` succeeds

#### Scenario: History survives a daemon that cannot start

- **WHEN** a command completes and the daemon cannot be reached
- **THEN** atuin saves the history record locally

#### Scenario: Search uses the default mode

- **WHEN** the user presses Ctrl+R
- **THEN** atuin searches in `fuzzy` mode, because the config does not set `search_mode`

### Requirement: Retired AI files are removed from hosts

The chezmoi source SHALL NOT contain `dot_config/atuin/TERMINAL.md` or the AI permissions file, and `.chezmoiremove` SHALL list `.config/atuin/TERMINAL.md` and `.config/atuin/permissions.ai.toml`. atuin 18.25 removed Atuin AI, and 18.26 reads neither file.

#### Scenario: Live copies are deleted

- **WHEN** `chezmoi apply` runs on a host that has `~/.config/atuin/TERMINAL.md` or `~/.config/atuin/permissions.ai.toml`
- **THEN** both files are gone afterwards

## MODIFIED Requirements

### Requirement: Chezmoi-managed atuin configuration

A configuration file SHALL be managed by chezmoi at `dot_config/atuin/config.toml`, targeting `~/.config/atuin/config.toml`. The file SHALL only set non-default values — atuin defaults are not replicated. It SHALL NOT contain an `[ai]` section.

#### Scenario: Config applied on fresh machine

- **WHEN** the user runs `chezmoi apply`
- **THEN** `~/.config/atuin/config.toml` SHALL exist with daemon and theme configuration and no `[ai]` section

#### Scenario: Config does not replicate defaults

- **WHEN** the managed config file is read
- **THEN** it SHALL only contain keys whose values differ from atuin compiled defaults

## REMOVED Requirements

### Requirement: Daemon mode enabled with autostart

**Reason**: It promised no launchd service and an in-memory search index; atuin 18.24.2 installs a launchd agent, and Ctrl+R has always searched SQLite. Replaced by "Daemon runs under launchd with autostart".

**Migration**: None: the config keys stay. The first atuin 18.26 command installs the agent.

### Requirement: AI features enabled

**Reason**: atuin 18.25 removed Atuin AI; 18.26 ignores `[ai]` without a warning.

**Migration**: The `[ai]` section is deleted from the managed config.

### Requirement: AI shell integration in .zshrc

**Reason**: `atuin init zsh` no longer binds `?`; there is no AI widget to integrate.

**Migration**: The `.zshrc` comments about the `?` widget are deleted. Shells opened before the upgrade keep a dead `?` binding until they are closed.

### Requirement: AI permission grants are chezmoi-managed

**Reason**: Nothing in atuin 18.26 reads `permissions.ai.toml`.

**Migration**: The file leaves the source tree; `.chezmoiremove` deletes the live copy (see "Retired AI files are removed from hosts").
