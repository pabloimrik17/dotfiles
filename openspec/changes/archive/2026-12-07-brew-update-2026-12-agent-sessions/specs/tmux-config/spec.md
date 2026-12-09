## REMOVED Requirements

### Requirement: Mouse support

**Reason**: tmux 3.8 turns `mouse` on by default, so `set -g mouse on` only restated the default. Replaced by "Mouse support comes from the tmux default".

**Migration**: None: both hosts run tmux 3.8 when this lands. A host on an older tmux would lose the mouse until it upgrades.

## ADDED Requirements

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
