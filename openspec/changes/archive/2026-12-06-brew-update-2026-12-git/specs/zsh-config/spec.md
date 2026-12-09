# Spec Delta

## ADDED Requirements

### Requirement: Brew git comes before the system git on PATH

On macOS, the `.zshrc` SHALL put brew's git keg bin first on PATH, removing any earlier copy of the entry. The
path is chosen by an OS/arch template conditional: `/opt/homebrew/opt/git/bin` on ARM,
`/usr/local/opt/git/bin` on Intel. Startup SHALL NOT call `brew`. Only git moves ahead; every
other command keeps its PATH order. Linux is unchanged.

#### Scenario: Brew git wins on Apple Silicon macOS

- **WHEN** an interactive zsh starts on an ARM Mac whose PATH lists `/usr/bin` before `/opt/homebrew/bin`
- **THEN** `command -v git` resolves to `/opt/homebrew/opt/git/bin/git`, not Apple's `/usr/bin/git`

#### Scenario: Brew git wins on Intel macOS

- **WHEN** an interactive zsh starts on an Intel Mac
- **THEN** `command -v git` resolves to `/usr/local/opt/git/bin/git`

#### Scenario: Other commands keep their order

- **WHEN** an interactive zsh starts on macOS
- **THEN** commands that brew and macOS both provide, other than git, resolve as they did before this entry

#### Scenario: No duplicate entry

- **WHEN** a nested interactive zsh starts from a shell that already has the git keg bin on PATH
- **THEN** the entry is not added a second time

#### Scenario: Login shell that inherits PATH

- **WHEN** a login zsh starts inside tmux, where `path_helper` has moved the inherited git keg entry behind `/usr/bin`
- **THEN** the git keg bin is first on PATH again and appears once
