# cli-tool-expansion Specification

## Purpose

Declares the CLI tools that the install script installs with Homebrew: the packages, the taps they need, the binary each package installs, the work-only packages, and the manual instructions for hosts that are not macOS.

## Requirements

### Requirement: BREW_PACKAGES array includes all actively used CLI tools

In every render, the `BREW_PACKAGES` array SHALL contain the following 32 packages: `git`, `git-delta`, `starship`, `eza`, `bat`, `zoxide`, `atuin`, `fzf`, `ripgrep`, `lazygit`, `worktrunk`, `terminal-notifier`, `fd`, `beads`, `dolt`, `gh`, `tmux`, `uv`, `mas`, `wget`, `television`, `tarkah/tickrs/tickrs`, `achannarasappa/tap/ticker`, `age`, `mole`, `aoe`, `glow`, `mdfried`, `AlexsJones/llmfit/llmfit`, `tuicr`, `schpet/tap/linear`, `googleworkspace-cli`

#### Scenario: All packages listed in array

- **WHEN** the install script is rendered for machine type `personal`
- **THEN** the `BREW_PACKAGES` array contains exactly 32 entries

#### Scenario: direnv absent from array

- **WHEN** the install script is loaded
- **THEN** the `BREW_PACKAGES` array does NOT contain `direnv`

#### Scenario: television listed in array

- **WHEN** the install script is loaded
- **THEN** the `BREW_PACKAGES` array contains `television`

#### Scenario: tickrs listed in array

- **WHEN** the install script is loaded
- **THEN** the `BREW_PACKAGES` array contains `tarkah/tickrs/tickrs`
- **AND** it does NOT contain the bare entry `tickrs`

#### Scenario: ticker listed in array

- **WHEN** the install script is loaded
- **THEN** the `BREW_PACKAGES` array contains `achannarasappa/tap/ticker`
- **AND** it does NOT contain the bare entry `ticker`

#### Scenario: age listed in array

- **WHEN** the install script is loaded
- **THEN** the `BREW_PACKAGES` array contains `age`

#### Scenario: mole listed in array

- **WHEN** the install script is loaded
- **THEN** the `BREW_PACKAGES` array contains `mole`

#### Scenario: aoe listed in array

- **WHEN** the install script is loaded
- **THEN** the `BREW_PACKAGES` array contains `aoe`

#### Scenario: glow listed in array

- **WHEN** the install script is loaded
- **THEN** the `BREW_PACKAGES` array contains `glow`

#### Scenario: mdfried listed in array

- **WHEN** the install script is loaded
- **THEN** the `BREW_PACKAGES` array contains `mdfried`

#### Scenario: tuicr listed in array

- **WHEN** the install script is loaded
- **THEN** the `BREW_PACKAGES` array contains `tuicr`

#### Scenario: linear listed in array under its tap-qualified name

- **WHEN** the install script is loaded
- **THEN** the `BREW_PACKAGES` array contains `schpet/tap/linear`
- **AND** it does NOT contain the bare entry `linear`

### Requirement: Packages from a third-party tap use their qualified name

In `BREW_PACKAGES`, packages sourced from a third-party tap SHALL be listed by their fully-qualified name (`<user>/<tap>/<formula>`), not by bare formula name. Homebrew 6 refuses to load a formula from an untrusted tap when addressed by bare name, so a bare entry makes the package uninstallable on a fresh host.

#### Scenario: Tap-sourced packages are fully qualified

- **WHEN** the install script is loaded
- **THEN** every entry whose formula comes from a third-party tap is written as
  `<user>/<tap>/<formula>`, and no such entry appears as a bare formula name

### Requirement: Each tap-qualified package has a tap entry and a mapping

Four entries of the shared `BREW_PACKAGES` list are qualified — `tarkah/tickrs/tickrs`, `achannarasappa/tap/ticker`, `AlexsJones/llmfit/llmfit` and `schpet/tap/linear` — and each SHALL have a `BREW_TAPS` entry and its own `pkg_bin` arm, because the identity mapping would probe for a binary named after the qualified formula.

#### Scenario: tickrs maps to its own binary name

- **WHEN** `pkg_bin "tarkah/tickrs/tickrs"` is called
- **THEN** the function returns `tickrs` (via a dedicated `case` arm, not the identity mapping)

#### Scenario: ticker maps to its own binary name

- **WHEN** `pkg_bin "achannarasappa/tap/ticker"` is called
- **THEN** the function returns `ticker` (via a dedicated `case` arm, not the identity mapping)

#### Scenario: llmfit maps to its binary name

- **WHEN** `pkg_bin "AlexsJones/llmfit/llmfit"` is called
- **THEN** the function returns `llmfit` (via a dedicated `case` arm, not the identity mapping)

#### Scenario: linear maps to its binary name

- **WHEN** `pkg_bin "schpet/tap/linear"` is called
- **THEN** the function returns `linear` (via a dedicated `case` arm, not the identity mapping)

### Requirement: llmfit comes from its own tap

For llmfit the qualification also selects the channel: the bare name `llmfit` SHALL NOT be used in `BREW_PACKAGES`, because it resolves to the `homebrew/core` formula instead of the tap the `llmfit-install` capability requires.

#### Scenario: llmfit listed in array under its tap-qualified name

- **WHEN** the install script is loaded
- **THEN** the `BREW_PACKAGES` array contains `AlexsJones/llmfit/llmfit`
- **AND** it does NOT contain the bare entry `llmfit`

### Requirement: opencode is not a brew package

`opencode` SHALL NOT appear in `BREW_PACKAGES`; it is installed via its official script (see the `opencode-install` capability). Removing it also makes the `anomalyco/tap` tap unnecessary for this array.

#### Scenario: opencode absent from array

- **WHEN** the install script is loaded
- **THEN** the `BREW_PACKAGES` array does NOT contain `opencode`

### Requirement: Core formulae need no tap entry

`glow` and `mdfried` are both in `homebrew/core`, so they SHALL have no `BREW_TAPS` entry, and both use the identity `pkg_bin` mapping (binary name equals package name). `tuicr` is also in `homebrew/core`, so it requires no `BREW_TAPS` entry, and it uses the identity `pkg_bin` mapping.

#### Scenario: television maps to tv binary

- **WHEN** `pkg_bin "television"` is called
- **THEN** the function returns `tv`

#### Scenario: age maps to its own binary name

- **WHEN** `pkg_bin "age"` is called
- **THEN** the function returns `age` (via the default identity mapping)

#### Scenario: mole maps to its own binary name

- **WHEN** `pkg_bin "mole"` is called
- **THEN** the function returns `mole` (via the default identity mapping)

#### Scenario: aoe maps to its own binary name

- **WHEN** `pkg_bin "aoe"` is called
- **THEN** the function returns `aoe` (via the default identity mapping)

#### Scenario: glow maps to its own binary name

- **WHEN** `pkg_bin "glow"` is called
- **THEN** the function returns `glow` (via the default identity mapping)

#### Scenario: mdfried maps to its own binary name

- **WHEN** `pkg_bin "mdfried"` is called
- **THEN** the function returns `mdfried` (via the default identity mapping)

#### Scenario: tuicr maps to its own binary name

- **WHEN** `pkg_bin "tuicr"` is called
- **THEN** the function returns `tuicr` (via the default identity mapping)

### Requirement: googleworkspace-cli is not the gws formula

`googleworkspace-cli` is also in `homebrew/core`, so it requires no `BREW_TAPS` entry. Its binary is `gws`, not the package name, so it needs its own `pkg_bin` arm. The unrelated `homebrew/core` formula named `gws` SHALL NOT appear in `BREW_PACKAGES`: it installs a different `gws` binary, and Homebrew declares the two formulae as conflicting.

#### Scenario: googleworkspace-cli listed in array

- **WHEN** the install script is loaded
- **THEN** the `BREW_PACKAGES` array contains `googleworkspace-cli`
- **AND** it does NOT contain the unrelated formula `gws`

#### Scenario: googleworkspace-cli maps to the gws binary

- **WHEN** `pkg_bin "googleworkspace-cli"` is called
- **THEN** the function returns `gws` (via a dedicated `case` arm, not the identity mapping)

### Requirement: A work render adds the work packages

A render for the `work` machine type SHALL also contain the packages of the requirement "Work machines declare their own brew packages".

#### Scenario: The work render holds both lists

- **WHEN** the install script is rendered for machine type `work`
- **THEN** the `BREW_PACKAGES` array contains the 32 shared packages and the packages of the requirement "Work machines declare their own brew packages"

### Requirement: pkg_bin function maps all packages to their binary names

The `pkg_bin()` function SHALL map package names to their command-line binary names for idempotency checks. The mappings of the scenario "The declared mappings" SHALL exist. All other packages SHALL map to their own name (identity mapping via the default `*` case).

#### Scenario: git-delta maps to delta

- **WHEN** `pkg_bin "git-delta"` is called
- **THEN** the function returns `delta`

#### Scenario: Standard package maps to itself

- **WHEN** `pkg_bin "fd"` is called
- **THEN** the function returns `fd`

#### Scenario: The declared mappings

- **WHEN** `pkg_bin` is called with a package of this table
- **THEN** the function returns the binary beside it

| Package                     | Binary   |
| --------------------------- | -------- |
| `ripgrep`                   | `rg`     |
| `git-delta`                 | `delta`  |
| `worktrunk`                 | `wt`     |
| `beads`                     | `bd`     |
| `television`                | `tv`     |
| `tarkah/tickrs/tickrs`      | `tickrs` |
| `achannarasappa/tap/ticker` | `ticker` |
| `AlexsJones/llmfit/llmfit`  | `llmfit` |
| `schpet/tap/linear`         | `linear` |
| `googleworkspace-cli`       | `gws`    |

### Requirement: Tap-qualified packages have their own mapping

The four tap-qualified mappings of the scenario "The declared mappings" exist for a different reason than the others: the binary is not renamed, the package name is tap-qualified. `command -v achannarasappa/tap/ticker` can never succeed, so without an explicit arm the idempotency check fails on every run and the script reinstalls a package that is already present. Any future tap-qualified entry SHALL likewise get its own arm.

#### Scenario: Tap-qualified package maps to its unqualified binary

- **WHEN** `pkg_bin` is called with any tap-qualified entry of `BREW_PACKAGES`
  (`tarkah/tickrs/tickrs`, `achannarasappa/tap/ticker`, `AlexsJones/llmfit/llmfit`,
  `schpet/tap/linear`)
- **THEN** the function returns the bare binary name (`tickrs`, `ticker`, `llmfit`, `linear`), so
  the `command -v` skip check probes the real binary

### Requirement: googleworkspace-cli maps to a renamed binary

The `googleworkspace-cli` mapping SHALL return `gws`: it is a renamed binary, like `ripgrep` → `rg`: the formula installs a binary called `gws`, so `command -v googleworkspace-cli` can never succeed.

#### Scenario: googleworkspace-cli maps to gws

- **WHEN** `pkg_bin "googleworkspace-cli"` is called
- **THEN** the function returns `gws`, so the `command -v` skip check probes the real binary

### Requirement: git formula uses brew-specific installation check

For the `git` package specifically, the script SHALL NOT use `command -v git` for the skip check (because system git at `/usr/bin/git` would always match). Instead, it SHALL check whether brew's git is installed via `brew list git`.

#### Scenario: Only system git present

- **WHEN** `/usr/bin/git` exists but `brew list git` fails
- **THEN** `brew install git` is executed

#### Scenario: Brew git already installed

- **WHEN** `brew list git` succeeds
- **THEN** git installation is skipped with informational message

### Requirement: Atuin history imported on fresh machines

After brew packages are installed, the script SHALL check if atuin has zero history entries. If so, `atuin import auto` SHALL be run to import existing shell history (from `~/.zsh_history` or similar). This ensures autosuggestions work immediately on fresh machines.

#### Scenario: Fresh machine with existing zsh history

- **WHEN** atuin is installed and has no history entries
- **THEN** `atuin import auto` is executed

#### Scenario: History already present

- **WHEN** atuin already has history entries
- **THEN** the import step is skipped

### Requirement: Non-macOS fallback includes all new packages

The non-macOS branch of the install script SHALL list its brew packages in the manual installation instructions. opencode SHALL be listed under the official-script install instructions (not the brew package list), consistent with the macOS branch.

#### Scenario: Non-macOS instructions are complete

- **WHEN** the script runs on a non-macOS system
- **THEN** the printed instructions include `fd`, `gh`, `git-delta`, `git`, `tmux`, `uv`, and `wget` alongside the original packages (excluding `mas`, which is macOS-only), and opencode appears under the official-installer instructions (`curl -fsSL https://opencode.ai/install | bash`) rather than the brew package list

### Requirement: The manual instructions list the Markdown viewers

The CLI-tools list in the non-macOS branch SHALL include `glow` and `mdfried`. The `mdfried` entry SHALL note that its image / `mermaid` / Big-Header rendering requires a terminal that supports a graphics protocol (Kitty, iTerm2, or Sixel) and otherwise degrades to character rendering.

#### Scenario: New Markdown viewers listed in non-macOS instructions

- **WHEN** the script runs on a non-macOS system
- **THEN** the printed CLI-tools instructions include `glow` and `mdfried`, with `mdfried` annotated as requiring a graphics-capable terminal

### Requirement: The manual instructions list llmfit

The CLI-tools list in the non-macOS branch SHALL also include `llmfit`, listed by binary name rather than by its tap-qualified formula name, and SHALL NOT annotate it as macOS-only: upstream publishes Linux binaries. Its annotated entry SHALL name `brew install AlexsJones/llmfit/llmfit` and a brew-free fallback (`uv tool install -U llmfit`).

#### Scenario: llmfit listed in non-macOS instructions

- **WHEN** the script runs on a non-macOS system
- **THEN** the printed CLI-tools instructions include `llmfit` with its tap install and brew-free fallback, and no macOS-only notice

### Requirement: tv update-channels runs after brew packages group

After the brew packages group completes, if `tv` is available in PATH, the install script SHALL run `tv update-channels` to download community cable channels. This step SHALL be guarded by a `command -v tv` check and SHALL NOT fail the script if the download fails.

#### Scenario: Cable channels downloaded on fresh install

- **WHEN** television is newly installed via brew and the brew packages group completes
- **THEN** `tv update-channels` runs successfully

#### Scenario: tv not installed skips channel update

- **WHEN** the user skipped the brew packages group and `tv` is not in PATH
- **THEN** the `tv update-channels` step is skipped entirely

### Requirement: BREW_TAPS array registers third-party Homebrew taps before installs

The install script SHALL declare a `BREW_TAPS` array immediately above `BREW_PACKAGES` listing every third-party tap required by any package in `BREW_PACKAGES` or `BREW_CLI_CASKS`. Before the `BREW_PACKAGES` pre-scan runs, the script SHALL iterate `BREW_TAPS` and, for each entry, grant it trust with `brew trust --tap "$tap"` and then register it with `brew tap "$tap"`.

#### Scenario: Tap loop runs before package install loop

- **WHEN** the install script reaches the brew packages group
- **THEN** every entry in `BREW_TAPS` is trusted via `brew trust --tap "$tap"` and then tapped via
  `brew tap "$tap"`, before any `brew install` invocation

### Requirement: The tap loop is idempotent

`brew trust --tap` and `brew tap` SHALL be considered idempotent — re-running on a host where the tap is already trusted and registered SHALL succeed without re-fetching.

#### Scenario: Re-running on a tapped host is a no-op

- **WHEN** the install script runs on a host where every entry in `BREW_TAPS` is already trusted and
  tapped
- **THEN** each `brew trust --tap "$tap"` and `brew tap "$tap"` exits successfully without
  re-fetching the tap, and the script continues

#### Scenario: Untrusted tap fails the loop without failing the run

- **WHEN** `brew trust --tap "$tap"` or `brew tap "$tap"` exits non-zero for a `BREW_TAPS` entry
- **THEN** the loop logs `Failed to trust tap $tap` or `Failed to tap $tap` and increments the error
  counter, and a tap whose trust failed is not tapped
- **AND** the script continues to the pre-scan and install loop rather than aborting

### Requirement: The declared taps

The value of `BREW_TAPS` SHALL be `(tarkah/tickrs achannarasappa/tap AlexsJones/llmfit schpet/tap)` — the taps currently required (for the `tickrs`, `ticker`, `llmfit` and `linear` formulas respectively). A render for the `work` machine type SHALL add `elva-labs/elva`, `avivsinai/tap` and `clawscli/tap`, the taps of its work-only packages; no other render contains them.

#### Scenario: tarkah/tickrs is registered

- **WHEN** the install script is loaded
- **THEN** `BREW_TAPS` contains `tarkah/tickrs`

#### Scenario: achannarasappa/tap is registered

- **WHEN** the install script is loaded
- **THEN** `BREW_TAPS` contains `achannarasappa/tap`

#### Scenario: AlexsJones/llmfit is registered

- **WHEN** the install script is loaded
- **THEN** `BREW_TAPS` contains `AlexsJones/llmfit`

#### Scenario: schpet/tap is registered

- **WHEN** the install script is loaded
- **THEN** `BREW_TAPS` contains `schpet/tap`

#### Scenario: Work taps render only on a work machine

- **WHEN** the install script is rendered for machine type `work`
- **THEN** `BREW_TAPS` contains `elva-labs/elva`, `avivsinai/tap` and `clawscli/tap` after the four
  shared taps
- **AND** a render for machine type `personal` contains none of the three

### Requirement: Every declared tap is trusted

The script SHALL trust every entry in `BREW_TAPS`, for the whole class rather than for individual formulae, so no tap in the array runs on a weaker baseline than its siblings. Homebrew 6 gates third-party taps behind `brew trust`'s store. An untrusted tap's formulae are refused when addressed by bare name and omitted from `brew outdated`, so a package can fall arbitrarily far behind without being reported.

#### Scenario: Every declared tap is trusted

- **WHEN** the install script has completed the tap loop
- **THEN** every entry in `BREW_TAPS` is trusted, and no entry is left untrusted while another is
  trusted

#### Scenario: Trusted taps appear in outdated reporting

- **WHEN** a formula from a `BREW_TAPS` entry has a newer version available
- **THEN** `brew outdated` reports it without requiring the fully-qualified name to be passed
  explicitly

### Requirement: Trust is granted before the tap is registered

Trust SHALL be granted before the tap is registered. `brew tap` is gated as well: on a host where the tap is neither trusted nor registered, its post-tap audit fails with `Refusing to load formula … from untrusted tap`, rolls the clone back and exits non-zero. `brew trust --tap` only writes the trust store and succeeds for a tap that is not registered yet, so trusting first lets `brew tap` pass its audit on the first run on a fresh host.

#### Scenario: Fully-qualified install bypasses the trust gate

- **WHEN** the tap loop runs on a Homebrew 6 host where `AlexsJones/llmfit` is neither trusted nor
  registered
- **THEN** the tap is trusted before `brew tap AlexsJones/llmfit` runs, the tap registers without an
  untrusted-tap refusal, and `brew install AlexsJones/llmfit/llmfit` resolves from it
- **AND** the install no longer depends on whether a fully-qualified reference is exempt from the gate

### Requirement: Only the declared taps are trusted

Trusting a tap grants it the right to run arbitrary Ruby on every host these dotfiles provision. That SHALL be accepted for the taps declared in `BREW_TAPS` and for no other tap. Trusting every declared tap supersedes the `add-llmfit` decision not to add a `brew trust` step, which left the tap loop failing once per fresh host and the three taps on two baselines — two trusted by hand, one not.

#### Scenario: A tap that is not declared

- **WHEN** a third-party tap is not in `BREW_TAPS`
- **THEN** the install script does not trust it

### Requirement: Work machines declare their own brew packages

On macOS, a render for the `work` machine type SHALL add `act`, `elva-labs/elva/awsesh`,
`avivsinai/tap/bitbucket-cli`, `cocoapods`, `commitizen`, `mongosh` and `watchman` to
`BREW_PACKAGES`, and `azure-cli`, `clawscli/tap/claws` and `zulu@17` to `BREW_CLI_CASKS`. A render
for any other machine type, or without one, SHALL contain none of them. They are installed and
frozen like every other entry of those arrays.

#### Scenario: Work render adds the work packages

- **WHEN** the install script is rendered for machine type `work`
- **THEN** `BREW_PACKAGES` contains the seven work formulae and `BREW_CLI_CASKS` contains the three
  work casks, each tap-sourced entry written as `<user>/<tap>/<name>`

#### Scenario: Personal render omits them

- **WHEN** the install script is rendered for machine type `personal`
- **THEN** neither array contains any of the ten work entries

#### Scenario: Config without a machine type

- **WHEN** the install script is rendered from a config that has no machine type
- **THEN** it renders without error and contains none of the ten work entries

#### Scenario: Non-macOS fallback omits them

- **WHEN** the script runs on a non-macOS system
- **THEN** its printed instructions name none of the ten work entries

### Requirement: Work-only formulae map to their binaries

`pkg_bin` SHALL map `elva-labs/elva/awsesh` to `awsesh`, `avivsinai/tap/bitbucket-cli` to `bkt`,
`cocoapods` to `pod` and `commitizen` to `cz`. `act`, `mongosh` and `watchman` SHALL use the
identity mapping.

#### Scenario: awsesh maps to its own binary name

- **WHEN** `pkg_bin "elva-labs/elva/awsesh"` is called
- **THEN** the function returns `awsesh` (via a dedicated `case` arm, not the identity mapping)

#### Scenario: bitbucket-cli maps to bkt

- **WHEN** `pkg_bin "avivsinai/tap/bitbucket-cli"` is called
- **THEN** the function returns `bkt`

#### Scenario: cocoapods maps to pod

- **WHEN** `pkg_bin "cocoapods"` is called
- **THEN** the function returns `pod`

#### Scenario: commitizen maps to cz

- **WHEN** `pkg_bin "commitizen"` is called
- **THEN** the function returns `cz`
