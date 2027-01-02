## ADDED Requirements

### Requirement: Default editor is vim

The zshrc SHALL set `EDITOR` and `VISUAL` to `vim`, on every machine and in SSH sessions alike.

#### Scenario: New shell

- **WHEN** an interactive zsh starts
- **THEN** `EDITOR` and `VISUAL` are both `vim`

#### Scenario: Git waits for vim

- **WHEN** `git commit` without `-m` runs in an interactive shell with no `GIT_EDITOR`
- **THEN** the message file opens in `vim` in the same terminal and git continues when `vim` exits

### Requirement: zshconfig opens the zshrc in the default editor

The `zshconfig` alias SHALL open `~/.zshrc` with the command in `EDITOR` at the time it runs, split into words, so a value with flags works in zsh.

#### Scenario: zshconfig with the default editor

- **WHEN** `EDITOR` is `vim` and the user types `zshconfig`
- **THEN** `vim` opens `~/.zshrc`

#### Scenario: zshconfig with a value that has flags

- **WHEN** `EDITOR` is `code --wait` and the user types `zshconfig`
- **THEN** `code` runs with the arguments `--wait` and the path of `~/.zshrc`
