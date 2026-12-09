# Capability: television-config

## Purpose

Television TUI configuration -- theme, keybindings, channel triggers, and UI preferences managed by chezmoi.

## Requirements

### Requirement: Television config.toml is managed by chezmoi

A chezmoi-managed `dot_config/television/config.toml` SHALL be deployed to `~/.config/television/config.toml`. This file SHALL contain theme selection, shell integration settings, UI preferences, and keybinding overrides.

#### Scenario: Config deployed on chezmoi apply

- **WHEN** `chezmoi apply` runs
- **THEN** `~/.config/television/config.toml` exists with the managed configuration

### Requirement: Theme is catppuccin-mocha-mauve

The config SHALL set `theme = "catppuccin-mocha-mauve"` under `[ui]`. A corresponding theme file SHALL be managed by chezmoi at `dot_config/television/themes/catppuccin-mocha-mauve.toml`, sourced from the [catppuccin/television](https://github.com/catppuccin/television) repository.

#### Scenario: Television uses catppuccin-mocha-mauve theme

- **WHEN** `tv` launches
- **THEN** the UI renders with catppuccin-mocha colors with mauve accent

#### Scenario: Theme file exists alongside config

- **WHEN** `chezmoi apply` runs
- **THEN** `~/.config/television/themes/catppuccin-mocha-mauve.toml` exists

### Requirement: Shell integration configures Ctrl+T for smart autocomplete

The config SHALL set `[shell_integration.keybindings]` with `smart_autocomplete = "ctrl-t"`. Ctrl+R SHALL be disabled inside tv's TUI via `ctrl-r = "no_op"` in the `[keybindings]` section. Shell-level Ctrl+R ownership is handled by init ordering in zshrc: atuin inits after tv and overwrites the binding.

#### Scenario: Ctrl+T triggers smart autocomplete

- **WHEN** tv reads its config.toml
- **THEN** Ctrl+T is bound to tv smart autocomplete in the shell

#### Scenario: Ctrl+R disabled in tv TUI

- **WHEN** the user presses Ctrl+R inside tv's TUI
- **THEN** nothing happens (no_op)

#### Scenario: Ctrl+R owned by atuin in shell

- **WHEN** the user presses Ctrl+R in the shell prompt
- **THEN** atuin launches because its init runs after tv's init in zshrc

### Requirement: Channel triggers map commands to appropriate channels

The config SHALL define `[shell_integration.channel_triggers]` with at least the triggers listed in the scenario "Required triggers present". It SHALL NOT map `z`: zoxide is initialized with `--cmd cd`, so no `z` command exists.

#### Scenario: git checkout triggers git-branch channel

- **WHEN** the user types `git checkout ` and presses Ctrl+T
- **THEN** tv launches with the `git-branch` channel

#### Scenario: bun run triggers npm-scripts channel

- **WHEN** the user types `bun run ` and presses Ctrl+T
- **THEN** tv launches with the `npm-scripts` channel

#### Scenario: Unknown command falls back to files

- **WHEN** the user types an unrecognized command and presses Ctrl+T
- **THEN** tv launches with the default `files` channel

#### Scenario: No trigger for a command that does not exist

- **WHEN** reading `[shell_integration.channel_triggers]`
- **THEN** no channel lists `z` as a trigger

#### Scenario: Required triggers present

- **WHEN** reading `[shell_integration.channel_triggers]`
- **THEN** it maps at least these commands to these channels:

| Channel           | Trigger commands                                               |
| ----------------- | -------------------------------------------------------------- |
| git-branch        | git checkout, git switch, git merge, git rebase                |
| git-log           | git show, git revert, git cherry-pick                          |
| git-diff          | git add, git restore                                           |
| git-stash         | git stash apply, git stash pop, git stash drop                 |
| docker-images     | docker run, docker rmi                                         |
| docker-containers | docker stop, docker start, docker rm, docker logs, docker exec |
| ssh-hosts         | ssh, scp                                                       |
| tmux-sessions     | tmux attach, tmux switch                                       |
| dirs              | cd, ls, rmdir                                                  |
| npm-scripts       | bun run                                                        |
| brew-packages     | brew uninstall, brew info                                      |

### Requirement: Help panel is visible by default

The config SHALL set `[ui.help_panel]` with `hidden = false` so that keybinding help is visible when tv launches, aiding discoverability.

#### Scenario: Help panel shows on launch

- **WHEN** tv launches with default config
- **THEN** the help panel is visible showing available keybindings

### Requirement: Preview panel size is 55%

The config SHALL set `[ui.preview_panel]` with `size = 55` for a slightly more generous preview than the default 50%.

#### Scenario: Preview panel takes 55% of screen

- **WHEN** tv launches in landscape mode
- **THEN** the preview panel occupies 55% of the horizontal space
