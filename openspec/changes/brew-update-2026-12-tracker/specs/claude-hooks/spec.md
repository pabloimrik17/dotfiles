# Spec Delta

## MODIFIED Requirements

### Requirement: bd CLI is installed via brew

The brew packages list in `run_onchange_install-packages.sh.tmpl` SHALL include `beads` (the Homebrew formula that provides the `bd` CLI) so that the beads CLI is available on PATH for hooks to function. The `pkg_bin` mapping SHALL resolve `beads` to `bd` for the already-installed check.

`beads` is a frozen package (`brew-version-pins`): it is installed when absent and the freeze pins the installed version.

#### Scenario: Fresh machine setup

- **WHEN** `chezmoi apply` runs the install script and the user confirms the brew packages group
- **THEN** `bd` is installed via `brew install beads`
- **AND** the freeze pins `beads` in the same run

#### Scenario: Already installed

- **WHEN** the `bd` command is already available on the machine
- **THEN** the brew packages group skips `beads` installation and reports it as already installed
