# Spec Delta

## ADDED Requirements

### Requirement: Work machines declare their own brew packages

On macOS, a render for the `work` machine type SHALL add `elva-labs/elva/awsesh`,
`avivsinai/tap/bitbucket-cli`, `cocoapods`, `commitizen`, `mongosh` and `watchman` to
`BREW_PACKAGES`, and `azure-cli`, `clawscli/tap/claws` and `zulu@17` to `BREW_CLI_CASKS`. A render
for any other machine type, or without one, SHALL contain none of them. They are installed and
frozen like every other entry of those arrays.

#### Scenario: Work render adds the work packages

- **WHEN** the install script is rendered for machine type `work`
- **THEN** `BREW_PACKAGES` contains the six work formulae and `BREW_CLI_CASKS` contains the three
  work casks, each tap-sourced entry written as `<user>/<tap>/<name>`

#### Scenario: Personal render omits them

- **WHEN** the install script is rendered for machine type `personal`
- **THEN** neither array contains any of the nine work entries

#### Scenario: Config without a machine type

- **WHEN** the install script is rendered from a config that has no machine type
- **THEN** it renders without error and contains none of the nine work entries

#### Scenario: Non-macOS fallback omits them

- **WHEN** the script runs on a non-macOS system
- **THEN** its printed instructions name none of the nine work entries

### Requirement: Work-only formulae map to their binaries

`pkg_bin` SHALL map `elva-labs/elva/awsesh` to `awsesh`, `avivsinai/tap/bitbucket-cli` to `bkt`,
`cocoapods` to `pod` and `commitizen` to `cz`. `mongosh` and `watchman` SHALL use the identity
mapping.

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

### Requirement: act is declared for every host

`act` SHALL be in `BREW_PACKAGES` for every machine type, and the non-macOS branch SHALL list it
among its CLI tools.

#### Scenario: act in every macOS render

- **WHEN** the install script is rendered for machine type `personal` or `work`
- **THEN** `BREW_PACKAGES` contains `act`

#### Scenario: act in the non-macOS instructions

- **WHEN** the script runs on a non-macOS system
- **THEN** the printed CLI-tools instructions include `act`

## MODIFIED Requirements

### Requirement: BREW_PACKAGES array includes all actively used CLI tools

In every render, the `BREW_PACKAGES` array SHALL contain the following 33 packages:

`git`, `git-delta`, `starship`, `eza`, `bat`, `zoxide`, `atuin`, `fzf`, `ripgrep`,
`lazygit`, `worktrunk`, `terminal-notifier`, `fd`, `direnv`, `beads`, `gh`, `tmux`,
`uv`, `mas`, `wget`, `television`, `tarkah/tickrs/tickrs`, `achannarasappa/tap/ticker`,
`age`, `mole`, `aoe`, `glow`, `mdfried`, `AlexsJones/llmfit/llmfit`, `tuicr`,
`schpet/tap/linear`, `googleworkspace-cli`, `act`

Packages sourced from a third-party tap SHALL be listed by their fully-qualified name
(`<user>/<tap>/<formula>`), not by bare formula name. Homebrew 6 refuses to load a formula from an
untrusted tap when addressed by bare name, so a bare entry makes the package uninstallable on a
fresh host. Four entries are qualified — `tarkah/tickrs/tickrs`, `achannarasappa/tap/ticker`,
`AlexsJones/llmfit/llmfit` and `schpet/tap/linear` — and each needs a `BREW_TAPS` entry and its own
`pkg_bin` arm, because the identity mapping would probe for a binary named after the qualified
formula.

`opencode` SHALL NOT appear in `BREW_PACKAGES`; it is installed via its official script
(see the `opencode-install` capability). Removing it also makes the `anomalyco/tap` tap
unnecessary for this array.

`glow` and `mdfried` are both in `homebrew/core`, so they require no `BREW_TAPS` entry, and both
use the identity `pkg_bin` mapping (binary name equals package name).

`tuicr` is also in `homebrew/core`, so it requires no `BREW_TAPS` entry, and it uses the identity
`pkg_bin` mapping.

`googleworkspace-cli` is also in `homebrew/core`, so it requires no `BREW_TAPS` entry. Its binary is
`gws`, not the package name, so it needs its own `pkg_bin` arm. The unrelated `homebrew/core`
formula named `gws` SHALL NOT appear in `BREW_PACKAGES`: it installs a different `gws` binary, and
Homebrew declares the two formulae as conflicting.

`act` is also in `homebrew/core`, so it requires no `BREW_TAPS` entry, and it uses the identity
`pkg_bin` mapping.

A render for the `work` machine type also contains the packages of the requirement "Work machines
declare their own brew packages".

For llmfit the qualification also selects the channel: the bare name `llmfit` SHALL NOT be used,
because it resolves to the `homebrew/core` formula instead of the tap the `llmfit-install`
capability requires.

#### Scenario: All packages listed in array

- **WHEN** the install script is rendered for machine type `personal`
- **THEN** the `BREW_PACKAGES` array contains exactly 33 entries

#### Scenario: opencode absent from array

- **WHEN** the install script is loaded
- **THEN** the `BREW_PACKAGES` array does NOT contain `opencode`

#### Scenario: Tap-sourced packages are fully qualified

- **WHEN** the install script is loaded
- **THEN** every entry whose formula comes from a third-party tap is written as
  `<user>/<tap>/<formula>`, and no such entry appears as a bare formula name

#### Scenario: television listed in array

- **WHEN** the install script is loaded
- **THEN** the `BREW_PACKAGES` array contains `television`

#### Scenario: television maps to tv binary

- **WHEN** `pkg_bin "television"` is called
- **THEN** the function returns `tv`

#### Scenario: tickrs listed in array

- **WHEN** the install script is loaded
- **THEN** the `BREW_PACKAGES` array contains `tarkah/tickrs/tickrs`
- **AND** it does NOT contain the bare entry `tickrs`

#### Scenario: tickrs maps to its own binary name

- **WHEN** `pkg_bin "tarkah/tickrs/tickrs"` is called
- **THEN** the function returns `tickrs` (via a dedicated `case` arm, not the identity mapping)

#### Scenario: ticker listed in array

- **WHEN** the install script is loaded
- **THEN** the `BREW_PACKAGES` array contains `achannarasappa/tap/ticker`
- **AND** it does NOT contain the bare entry `ticker`

#### Scenario: ticker maps to its own binary name

- **WHEN** `pkg_bin "achannarasappa/tap/ticker"` is called
- **THEN** the function returns `ticker` (via a dedicated `case` arm, not the identity mapping)

#### Scenario: age listed in array

- **WHEN** the install script is loaded
- **THEN** the `BREW_PACKAGES` array contains `age`

#### Scenario: age maps to its own binary name

- **WHEN** `pkg_bin "age"` is called
- **THEN** the function returns `age` (via the default identity mapping)

#### Scenario: mole listed in array

- **WHEN** the install script is loaded
- **THEN** the `BREW_PACKAGES` array contains `mole`

#### Scenario: mole maps to its own binary name

- **WHEN** `pkg_bin "mole"` is called
- **THEN** the function returns `mole` (via the default identity mapping)

#### Scenario: aoe listed in array

- **WHEN** the install script is loaded
- **THEN** the `BREW_PACKAGES` array contains `aoe`

#### Scenario: aoe maps to its own binary name

- **WHEN** `pkg_bin "aoe"` is called
- **THEN** the function returns `aoe` (via the default identity mapping)

#### Scenario: glow listed in array

- **WHEN** the install script is loaded
- **THEN** the `BREW_PACKAGES` array contains `glow`

#### Scenario: glow maps to its own binary name

- **WHEN** `pkg_bin "glow"` is called
- **THEN** the function returns `glow` (via the default identity mapping)

#### Scenario: mdfried listed in array

- **WHEN** the install script is loaded
- **THEN** the `BREW_PACKAGES` array contains `mdfried`

#### Scenario: mdfried maps to its own binary name

- **WHEN** `pkg_bin "mdfried"` is called
- **THEN** the function returns `mdfried` (via the default identity mapping)

#### Scenario: llmfit listed in array under its tap-qualified name

- **WHEN** the install script is loaded
- **THEN** the `BREW_PACKAGES` array contains `AlexsJones/llmfit/llmfit`
- **AND** it does NOT contain the bare entry `llmfit`

#### Scenario: llmfit maps to its binary name

- **WHEN** `pkg_bin "AlexsJones/llmfit/llmfit"` is called
- **THEN** the function returns `llmfit` (via a dedicated `case` arm, not the identity mapping)

#### Scenario: tuicr listed in array

- **WHEN** the install script is loaded
- **THEN** the `BREW_PACKAGES` array contains `tuicr`

#### Scenario: tuicr maps to its own binary name

- **WHEN** `pkg_bin "tuicr"` is called
- **THEN** the function returns `tuicr` (via the default identity mapping)

#### Scenario: linear listed in array under its tap-qualified name

- **WHEN** the install script is loaded
- **THEN** the `BREW_PACKAGES` array contains `schpet/tap/linear`
- **AND** it does NOT contain the bare entry `linear`

#### Scenario: linear maps to its binary name

- **WHEN** `pkg_bin "schpet/tap/linear"` is called
- **THEN** the function returns `linear` (via a dedicated `case` arm, not the identity mapping)

#### Scenario: googleworkspace-cli listed in array

- **WHEN** the install script is loaded
- **THEN** the `BREW_PACKAGES` array contains `googleworkspace-cli`
- **AND** it does NOT contain the unrelated formula `gws`

#### Scenario: googleworkspace-cli maps to the gws binary

- **WHEN** `pkg_bin "googleworkspace-cli"` is called
- **THEN** the function returns `gws` (via a dedicated `case` arm, not the identity mapping)

### Requirement: BREW_TAPS array registers third-party Homebrew taps before installs

The install script SHALL declare a `BREW_TAPS` array immediately above `BREW_PACKAGES` listing every
third-party tap required by any package in `BREW_PACKAGES` or `BREW_CLI_CASKS`. Before the `BREW_PACKAGES` pre-scan
runs, the script SHALL iterate `BREW_TAPS` and, for each entry, grant it trust with
`brew trust --tap "$tap"` and then register it with `brew tap "$tap"`. Both commands SHALL be
considered idempotent — re-running on a host where the tap is already trusted and registered SHALL
succeed without re-fetching.

The value of `BREW_TAPS` SHALL be `(tarkah/tickrs achannarasappa/tap AlexsJones/llmfit schpet/tap)`
— the taps currently required (for the `tickrs`, `ticker`, `llmfit` and `linear` formulas
respectively). A render for the `work` machine type SHALL add `elva-labs/elva`, `avivsinai/tap` and
`clawscli/tap`, the taps of its work-only packages; no other render contains them.

Homebrew 6 gates third-party taps behind `brew trust`'s store. An untrusted tap's formulae are
refused when addressed by bare name and omitted from `brew outdated`, so a package can fall
arbitrarily far behind without being reported. `brew tap` is gated as well: on a host where the tap
is neither trusted nor registered, its post-tap audit fails with
`Refusing to load formula … from untrusted tap`, rolls the clone back and exits non-zero. The script
SHALL therefore trust every entry in `BREW_TAPS`, for the whole class rather than for individual
formulae, so no tap in the array runs on a weaker baseline than its siblings.

Trust SHALL be granted before the tap is registered. `brew trust --tap` only writes the trust store
and succeeds for a tap that is not registered yet, so trusting first lets `brew tap` pass its audit
on the first run on a fresh host.

This supersedes the `add-llmfit` decision not to add a `brew trust` step, which left the tap loop
failing once per fresh host and the three taps on two baselines — two trusted by hand, one not.
Trusting a tap grants it the right to run arbitrary Ruby on every host these dotfiles provision.
That is accepted for the taps declared in `BREW_TAPS` and for no other tap.

#### Scenario: Tap loop runs before package install loop

- **WHEN** the install script reaches the brew packages group
- **THEN** every entry in `BREW_TAPS` is trusted via `brew trust --tap "$tap"` and then tapped via
  `brew tap "$tap"`, before any `brew install` invocation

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

#### Scenario: Fully-qualified install bypasses the trust gate

- **WHEN** the tap loop runs on a Homebrew 6 host where `AlexsJones/llmfit` is neither trusted nor
  registered
- **THEN** the tap is trusted before `brew tap AlexsJones/llmfit` runs, the tap registers without an
  untrusted-tap refusal, and `brew install AlexsJones/llmfit/llmfit` resolves from it
- **AND** the install no longer depends on whether a fully-qualified reference is exempt from the gate

#### Scenario: Every declared tap is trusted

- **WHEN** the install script has completed the tap loop
- **THEN** every entry in `BREW_TAPS` is trusted, and no entry is left untrusted while another is
  trusted

#### Scenario: Trusted taps appear in outdated reporting

- **WHEN** a formula from a `BREW_TAPS` entry has a newer version available
- **THEN** `brew outdated` reports it without requiring the fully-qualified name to be passed
  explicitly

#### Scenario: Work taps render only on a work machine

- **WHEN** the install script is rendered for machine type `work`
- **THEN** `BREW_TAPS` contains `elva-labs/elva`, `avivsinai/tap` and `clawscli/tap` after the four
  shared taps
- **AND** a render for machine type `personal` contains none of the three
