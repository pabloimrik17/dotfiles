## ADDED Requirements

### Requirement: Config does not restate starship defaults

`dot_config/starship.toml` SHALL NOT set a key to the value starship 1.28.0 uses when the key is absent. A default the prompt depends on is described by a requirement, not restated in the file.

#### Scenario: No default-equal values

- **WHEN** each key in `dot_config/starship.toml` is compared with starship's default for that key
- **THEN** no key holds its default value

#### Scenario: Former explicit defaults are absent

- **WHEN** reading `dot_config/starship.toml`
- **THEN** it has no `[character]` section, no `directory.home_symbol`, `directory.truncate_to_repo` or `directory.truncation_length`, no `cmd_duration.min_time` or `cmd_duration.show_milliseconds`, no `git_status.untracked` or `git_status.conflicted`, and no `nodejs.symbol`

### Requirement: Prompt character comes from the starship default

The prompt character SHALL be starship's default: `❯` in bold green after success, `❯` in bold red after failure, `❮` in bold green in vi command mode.

#### Scenario: Last command succeeded

- **WHEN** the previous command exited with code 0
- **THEN** the prompt character is `❯` in bold green

#### Scenario: Last command failed

- **WHEN** the previous command exited with a non-zero code
- **THEN** the prompt character is `❯` in bold red

## MODIFIED Requirements

### Requirement: Directory truncation with repo awareness

The `[directory]` section SHALL set `truncation_symbol = "…/"`. The path SHALL be truncated to the repository root and to 3 components, which are starship's defaults (`truncate_to_repo = true`, `truncation_length = 3`) and are not set. The preset's `read_only` symbol SHALL be preserved.

#### Scenario: Inside a git repo

- **WHEN** the current directory is inside a git repository
- **THEN** the directory path is shown relative to the repository root

#### Scenario: Truncation indicator

- **WHEN** the directory path exceeds 3 components
- **THEN** the truncated portion is replaced with `…/`

#### Scenario: Preset symbol preserved

- **WHEN** the directory is read-only
- **THEN** the Nerd Font preset read-only symbol (` 󰌾`) is shown

### Requirement: Explicit command duration config

The `[cmd_duration]` section SHALL set only `style = 'yellow'`. The threshold (2 s) and the hidden milliseconds are starship's defaults and are not set.

#### Scenario: Long command

- **WHEN** a command takes longer than 2 seconds
- **THEN** the duration is shown in yellow without milliseconds

#### Scenario: Short command

- **WHEN** a command completes in under 2 seconds
- **THEN** no duration is shown

### Requirement: Disable unused modules

`conda`, `guix_shell` and `nix_shell` SHALL be set to `disabled = true`, with no other key. `hg_branch`, `fossil_branch` and `pijul_channel` are off by default and SHALL NOT appear in the file. All programming language modules (python, rust, golang, java, ruby, etc.) SHALL remain enabled with auto-detection.

#### Scenario: Entering a Mercurial repo

- **WHEN** the user enters a directory containing a `.hg` folder
- **THEN** no Mercurial branch information is shown in the prompt

#### Scenario: Entering a Rust project

- **WHEN** the user enters a directory containing `Cargo.toml`
- **THEN** the Rust version is shown (auto-detect remains active)

### Requirement: Preserve Nerd Font Symbols preset

The symbol overrides copied from the Nerd Font Symbols preset SHALL be preserved for every module that can render, except a symbol equal to starship's default ("Config does not restate starship defaults"). A symbol SHALL NOT be kept for a module that never renders: `os` and `memory_usage` (off by default, not enabled) and the modules this file disables. The copy is not resynced with newer presets. New configuration sections SHALL add to or merge with preset entries.

#### Scenario: Existing symbol override with new config

- **WHEN** a module has both a preset symbol (e.g., `[directory]` `read_only`) and new config (e.g., `truncation_symbol`)
- **THEN** both the preset symbol and the new config are present in the section

#### Scenario: No symbols for modules that never render

- **WHEN** reading `dot_config/starship.toml`
- **THEN** it has no `[os.symbols]` or `[memory_usage]` section and no `symbol` key under `conda`, `guix_shell` or `nix_shell`

## REMOVED Requirements

### Requirement: Explicit character module

**Reason**: The three symbols equal starship's defaults. Replaced by "Prompt character comes from the starship default".

**Migration**: None: the prompt renders the same.
