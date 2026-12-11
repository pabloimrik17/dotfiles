## ADDED Requirements

### Requirement: nvm's default Node is resolved from its default alias

The shell SHALL resolve nvm's default Node from `$NVM_DIR/alias/default` (`NVM_DIR` defaults to `~/.nvm`) without sourcing `nvm.sh`, in this order: the exact installed version; else the alias chain, to a bounded depth; else the highest installed version of that major; else the highest installed version. With no installed version it SHALL leave `PATH` unchanged. It SHALL fork no process and print nothing.

#### Scenario: Exact version

- **WHEN** `alias/default` holds `26.13.1` or `v26.13.1` and `versions/node/v26.13.1` exists
- **THEN** `v26.13.1` is selected

#### Scenario: LTS alias chain

- **WHEN** `alias/default` holds `lts/*`, `alias/lts/*` holds `lts/lithium` and `alias/lts/lithium` holds `v26.13.1`, which is installed
- **THEN** `v26.13.1` is selected

#### Scenario: Major only

- **WHEN** `alias/default` holds `24` and `v24.18.0` and `v24.21.0` are installed
- **THEN** `v24.21.0` is selected

#### Scenario: Pinned version missing

- **WHEN** `alias/default` holds `24.12.0`, which is not installed, and `v24.18.0` and `v26.13.1` are installed
- **THEN** `v24.18.0` is selected

#### Scenario: Alias unset or unresolvable

- **WHEN** `alias/default` is missing, empty, holds `node` or `stable`, or its chain ends in a version of a major that is not installed
- **THEN** the highest installed version is selected

#### Scenario: Alias cycle

- **WHEN** two alias files name each other
- **THEN** resolution stops and the highest installed version is selected

#### Scenario: No Node installed

- **WHEN** `$NVM_DIR/versions/node` is missing or empty
- **THEN** `PATH` is unchanged and nothing is printed

### Requirement: Login shells put nvm's default Node first

`~/.zprofile` SHALL hold a managed block that puts the `bin/` of nvm's default Node (see "nvm's default Node is resolved from its default alias") first on `PATH`, removing any earlier copy of the entry. Because `~/.zprofile` runs after `/etc/zprofile`'s `path_helper`, the entry stays ahead of the system and Homebrew paths in login shells that do not read `~/.zshrc`. The block SHALL carry no OS, architecture or machine-type condition.

#### Scenario: Login shell without zshrc on Apple Silicon

- **WHEN** a non-interactive login zsh starts on an ARM Mac with Homebrew's node installed and an inherited `PATH` that lists nvm's entry after `/opt/homebrew/bin`
- **THEN** nvm's default Node `bin/` comes before `/opt/homebrew/bin`
- **AND** `command -v node` resolves to nvm's default version

#### Scenario: Login shell without zshrc on Intel

- **WHEN** a non-interactive login zsh starts on an Intel Mac
- **THEN** nvm's default Node `bin/` comes before `/usr/local/bin`

#### Scenario: Entry appears once

- **WHEN** a login zsh starts from a shell that already has nvm's default Node `bin/` on `PATH`
- **THEN** the entry is first and appears once

#### Scenario: Interactive and login shells agree

- **WHEN** an interactive login zsh and a non-interactive login zsh start with the same environment
- **THEN** both put the same nvm version first, once

### Requirement: ~/.zprofile keeps lines outside the managed block

chezmoi SHALL manage `~/.zprofile` by merging, not replacing: every line outside the marked block SHALL come out byte-identical and in its order, and the block SHALL be written once, last, so a line an installer appends after it cannot put another path ahead of nvm's Node. A begin marker without its end marker SHALL fail the merge and leave the file unchanged.

#### Scenario: Installer lines survive apply

- **WHEN** `~/.zprofile` holds Docker Desktop's or JetBrains Toolbox's line and `chezmoi apply` runs
- **THEN** those lines are unchanged and the block follows them

#### Scenario: Fresh machine

- **WHEN** `~/.zprofile` does not exist or is empty
- **THEN** `chezmoi apply` writes a file holding only the block

#### Scenario: Line appended after the block

- **WHEN** an installer appended a line after the block and `chezmoi apply` runs
- **THEN** the line keeps its place among the other lines and the block moves to the end

#### Scenario: Duplicate blocks

- **WHEN** the file holds the block twice
- **THEN** the result holds it once, last

#### Scenario: No trailing newline

- **WHEN** the last line outside the block has no trailing newline
- **THEN** a newline is added before the block and no other byte changes

#### Scenario: Unterminated block

- **WHEN** the file holds a begin marker without an end marker
- **THEN** the merge fails naming `~/.zprofile`, and the file is left unchanged
