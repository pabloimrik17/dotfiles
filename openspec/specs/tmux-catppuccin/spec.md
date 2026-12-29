# tmux-catppuccin Specification

## Purpose

Configure tmux to use the official Catppuccin plugin with Mocha flavor for status bar and pane border styling.
## Requirements

### Requirement: tmux uses Catppuccin plugin with Mocha flavor

The tmux configuration SHALL load the catppuccin/tmux plugin from `~/.config/tmux/plugins/catppuccin/tmux/catppuccin.tmux` with flavor set to `mocha` and window status style set to `rounded`. The plugin, pinned at v2.3.2, declares `fill` on `message-style` and `message-command-style` itself (since v2.3.1), so the configuration SHALL NOT append it.

#### Scenario: tmux session started

- **WHEN** user starts or attaches to a tmux session
- **THEN** the window list, status bar, and pane borders render with Catppuccin Mocha colors

#### Scenario: plugin not yet installed

- **WHEN** tmux starts and the plugin directory does not exist
- **THEN** tmux starts without errors (graceful degradation with default colors)

#### Scenario: command prompt paints the full bar (tmux ≥3.7)

- **WHEN** the user opens the command prompt (`prefix :`) or tmux displays a message under tmux 3.7+
- **THEN** the prompt/message line fills the entire status-line width with the Catppuccin overlay background instead of a partial overlay

#### Scenario: The configuration appends no fill

- **WHEN** reading `dot_tmux.conf`
- **THEN** no command appends `fill=` to `message-style` or `message-command-style`

### Requirement: The popup border accent is set again after the plugin

At the tail of the guarded `run` chain that loads the plugin, the chain SHALL re-set `popup-border-style` to the Mocha mauve accent (`tmux set -g popup-border-style 'fg=#cba6f7'`): the plugin's own conf sets `popup-border-style` to its `surface_1` color as part of the deferred load, and this re-set restores the accent color owned by the `tmux-config` capability's Popup styling requirement.

#### Scenario: Popup border accent survives Catppuccin's own popup styling

- **WHEN** the catppuccin plugin loads via the deferred `run -b` chain and sets its own `popup-border-style`
- **THEN** the chain's tail re-set immediately overrides it back to the Mocha mauve accent (`fg=#cba6f7`) owned by the `tmux-config` capability's Popup styling requirement

### Requirement: tmux status line shows application and session

The status line SHALL display two modules on the right side:

- `@catppuccin_status_application`: shows the running application name
- `@catppuccin_status_session`: shows the tmux session name

The left side SHALL be empty. Status right length SHALL be 100.

#### Scenario: status bar content

- **WHEN** user is in a tmux session running vim
- **THEN** the right status bar shows the application name ("vim") and the session name, styled with
  Catppuccin Mocha colors and rounded separators

### Requirement: status-right is expanded when it is drawn

`status-right` SHALL be assigned so that its format string is stored and expanded when the status line is drawn, NOT expanded once at the moment the assignment runs. The Catppuccin plugin that defines both `@catppuccin_status_*` variables is loaded later in the configuration, so an assignment that expands eagerly resolves both references against variables that do not exist yet and stores an empty string.

#### Scenario: status-right survives plugin load order

- **WHEN** the tmux configuration has been fully loaded, including the Catppuccin plugin
- **THEN** the stored value of `status-right` still contains both `@catppuccin_status_*` references
  rather than an expansion performed before the plugin defined them

### Requirement: status-right is never empty

`status-right` SHALL NOT be empty on a running server. The requirement had gone unmet since the modules were added: the two variables resolve correctly once the plugin is loaded, but `status-right` holds the empty result that was baked before it.

#### Scenario: Empty status-right is detectable

- **WHEN** the effective value of `status-right` is inspected on a running server
- **THEN** it is non-empty, so a regression to eager expansion is observable instead of silently
  rendering a blank right-hand status bar

### Requirement: tmux plugin installed by install script

The install script SHALL keep `~/.config/tmux/plugins/catppuccin/tmux/` at tag `v2.3.2` of `catppuccin/tmux`. When the directory does not exist it SHALL clone the tag with a shallow clone (`--depth 1`). When the directory is a checkout at another commit it SHALL fetch the tag shallowly and check it out. When the checkout is already at the tag it SHALL do nothing. A failure to move an existing checkout SHALL be a warning that names the directory and leaves it as it is.

#### Scenario: fresh install

- **WHEN** install script runs and `~/.config/tmux/plugins/catppuccin/tmux/` does not exist
- **THEN** the repo is cloned at the pinned tag with depth 1

#### Scenario: already installed

- **WHEN** install script runs and the directory is already at the pinned tag
- **THEN** nothing is fetched and an info message says so

#### Scenario: An older checkout moves to the pinned tag

- **GIVEN** the directory is a checkout of tag `v2.3.0`
- **WHEN** the install script runs
- **THEN** `git -C` that directory `describe --tags` prints `v2.3.2`

#### Scenario: A checkout that cannot move is left alone

- **GIVEN** the fetch of the pinned tag fails
- **WHEN** the install script runs
- **THEN** it prints a warning that names the directory, and the checkout is unchanged
