## ADDED Requirements

### Requirement: Default editor is chosen when the shell starts

The zshrc SHALL set `EDITOR` and `VISUAL` to the same value each time an interactive shell starts: `webstorm -e --wait` when `SSH_CONNECTION` is unset or empty and a `webstorm` command is on `PATH`, otherwise `vim`. The check SHALL run after every `PATH` change the zshrc makes.

#### Scenario: Local shell with WebStorm

- **WHEN** an interactive zsh starts with `webstorm` on `PATH` and `SSH_CONNECTION` unset
- **THEN** `EDITOR` and `VISUAL` are both `webstorm -e --wait`

#### Scenario: WebStorm missing

- **WHEN** an interactive zsh starts with no `webstorm` command on `PATH`
- **THEN** `EDITOR` and `VISUAL` are both `vim`

#### Scenario: SSH session

- **WHEN** an interactive zsh starts with `SSH_CONNECTION` set, even with `webstorm` on `PATH`
- **THEN** `EDITOR` and `VISUAL` are both `vim`

#### Scenario: Git waits for LightEdit

- **WHEN** `git commit` without `-m` runs in a local shell with `webstorm` on `PATH` and no `GIT_EDITOR`
- **THEN** the message file opens in WebStorm LightEdit and git waits until it is closed

### Requirement: zshconfig opens the zshrc in the default editor

The `zshconfig` alias SHALL open `~/.zshrc` with the command in `EDITOR` at the time it runs, split into words, so a value with flags works in zsh.

#### Scenario: zshconfig with a value that has flags

- **WHEN** `EDITOR` is `webstorm -e --wait` and the user types `zshconfig`
- **THEN** `webstorm` runs with the arguments `-e`, `--wait` and the path of `~/.zshrc`

#### Scenario: zshconfig under the fallback

- **WHEN** `EDITOR` is `vim` and the user types `zshconfig`
- **THEN** `vim` opens `~/.zshrc`
