# Capability: tmux-config

## Purpose

Configure tmux settings in `dot_tmux.conf` for terminal multiplexer behavior, event handling, and integration with tools running inside tmux sessions.
## Requirements

### Requirement: Focus event passthrough

`dot_tmux.conf` SHALL include `set -g focus-events on` so tmux forwards focus/unfocus events to applications running inside it.

#### Scenario: Setting present in config

- **WHEN** `dot_tmux.conf` is applied via chezmoi
- **THEN** tmux has `focus-events` set to `on`

#### Scenario: Vim autoread works

- **WHEN** a file is modified outside vim while vim is running inside tmux
- **AND** the user switches focus back to the tmux pane
- **THEN** vim receives the focus event (enabling features like `autoread` if configured)

### Requirement: Descriptive comment

Each setting in `dot_tmux.conf` SHALL have a comment line above it explaining its purpose, matching the existing comment style.

#### Scenario: Focus events comment

- **WHEN** reading `dot_tmux.conf`
- **THEN** `set -g focus-events on` has a comment above it describing its purpose (focus event forwarding for vim autoread and shell integration)

### Requirement: Graphics protocol passthrough

`dot_tmux.conf` SHALL include `set -g allow-passthrough on` so terminal graphics escape sequences
(the Kitty graphics protocol used by `mdfried`, and similar) pass through tmux to the application
running inside a pane. Without it, image/`mermaid`/Big-Header rendering inside tmux is intercepted
and degrades to character rendering. Per the existing comment-style requirement, the setting SHALL
carry an explanatory comment above it.

#### Scenario: Setting present in config

- **WHEN** `dot_tmux.conf` is applied via chezmoi
- **THEN** tmux has `allow-passthrough` set to `on`

#### Scenario: mdfried graphics survive inside tmux

- **WHEN** `mdfried` renders an embedded image or `mermaid` diagram in a pane inside tmux running under a graphics-capable terminal
- **THEN** the graphics are drawn rather than being stripped by tmux

#### Scenario: Passthrough setting comment

- **WHEN** reading `dot_tmux.conf`
- **THEN** `set -g allow-passthrough on` has a comment above it describing its purpose (let terminal graphics protocols reach applications inside tmux)

### Requirement: Popup styling

The tmux configuration SHALL style overlay popups with rounded border lines (`popup-border-lines rounded`) and a Catppuccin Mocha accent border color (`popup-border-style`), so popups launched by any tool (gh-dash tuicr review, future bindings) match the stack theme.

#### Scenario: Popup renders themed

- **WHEN** any `tmux display-popup` opens in a session using this configuration
- **THEN** the popup border uses rounded lines and the Catppuccin accent color

### Requirement: The popup accent survives the Catppuccin plugin

The popup accent color SHALL hold both with and without the catppuccin plugin installed: the plugin sets `popup-border-style` itself from a deferred `run -b`, which lands after the plain `set -g` lines, so the configuration SHALL also re-set it at the tail of that chain. That chain is the one defined by the `tmux-catppuccin` capability's "The popup border accent is set again after the plugin" requirement; if that chain changes, the popup-border-style re-set at its tail SHALL be preserved.

#### Scenario: Accent color survives the plugin load

- **WHEN** the catppuccin plugin is installed and its deferred load has completed
- **THEN** `popup-border-style` still reports the configured accent color, not the plugin's default

### Requirement: Mouse support comes from the tmux default

`dot_tmux.conf` SHALL NOT set the `mouse` option. tmux 3.8 or newer resolves it to `on`, which gives click-to-select-pane, border drag-to-resize and wheel-to-scrollback, in AoE sessions too: AoE asserts no mouse value of its own. `dot_tmux.conf` SHALL NOT turn the mouse off.

#### Scenario: No mouse line in the config

- **WHEN** reading `dot_tmux.conf`
- **THEN** no line sets the `mouse` option

#### Scenario: Mouse resolves to on

- **WHEN** a tmux 3.8 server has loaded the configuration
- **THEN** `tmux show -gv mouse` prints `on`

### Requirement: Current window is not underlined

`dot_tmux.conf` SHALL set `window-status-current-style` to `nounderscore`. tmux 3.8 changed the option's default to `underscore`, and the Catppuccin plugin does not set it, so the current window's pill would carry an underline (catppuccin/tmux#608). Per the comment-style requirement, the line SHALL carry a comment that names the tmux version and the issue.

#### Scenario: Setting present in config

- **WHEN** `dot_tmux.conf` is applied via chezmoi
- **THEN** tmux has `window-status-current-style` set to `nounderscore`

#### Scenario: Current window renders without underline

- **WHEN** a tmux 3.8 session with two windows is attached
- **THEN** the current window's status pill shows no underline
