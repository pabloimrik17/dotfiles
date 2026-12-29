# node-env-bootstrap Specification

## Purpose

Installs NVM and the pinned Node version, sets that version as nvm's default, and retires the corepack shims once the standalone pnpm is installed.

## Requirements

### Requirement: NVM is installed via official curl script

The script SHALL install NVM using the official curl installer from `https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.4/install.sh`. The script SHALL NOT use `brew install nvm`. The installer SHALL run with `PROFILE=/dev/null` to prevent it from modifying shell config files (chezmoi manages `.zshrc`).

#### Scenario: NVM installed on fresh Mac

- **WHEN** `$HOME/.nvm` does not exist
- **THEN** the NVM curl installer is executed and NVM is installed to `$HOME/.nvm`

#### Scenario: NVM already installed

- **WHEN** `$HOME/.nvm` directory already exists
- **THEN** NVM installation is skipped with informational message

### Requirement: NVM is sourced before pre-scan for idempotency

The script SHALL source `$NVM_DIR/nvm.sh` before the pre-scan, so nvm's default Node is on `PATH` for the groups that call `node` or `npm`. The pre-scan SHALL count three items from the filesystem: NVM (`$NVM_DIR`), the pinned version (`$NVM_DIR/versions/node/v<NODE_VERSION>`) and the `default` alias (`$NVM_DIR/alias/default` holding the pinned version, with or without `v`). A satisfied pre-scan SHALL NOT prompt or re-install on `chezmoi apply`.

#### Scenario: NVM already installed, node present

- **WHEN** NVM is installed, the pinned version is installed, and the `default` alias names it
- **THEN** the group reports "3/3 installed" without prompting

### Requirement: NVM/Node group has its own confirmation prompt

The entire NVM + Node sequence SHALL be gated by a single `confirm()` prompt, asked when any of the three pre-scan items is pending, also on machines that already have Node.

#### Scenario: User confirms Node setup

- **WHEN** the user confirms the NVM/Node group
- **THEN** NVM, the pinned Node version and the `default` alias are set up

#### Scenario: User declines Node setup

- **WHEN** the user declines the NVM/Node confirmation
- **THEN** NVM and Node are skipped

### Requirement: NVM/Node group handles failure gracefully

If the NVM curl installer fails, the script SHALL log an error and skip the Node step (it depends on NVM). If Node installation fails, the script SHALL log an error, leave the `default` alias unchanged and continue; the corepack shim retirement still runs.

#### Scenario: NVM install fails

- **WHEN** the NVM curl installer returns a non-zero exit code
- **THEN** an error is logged, and the Node step is skipped

#### Scenario: Node install fails but Node was already present

- **WHEN** `nvm install 26.13.1` fails but another Node version is installed
- **THEN** an error is logged, the `default` alias is unchanged, and the corepack shim retirement still runs

### Requirement: Corepack shims are retired once the standalone pnpm is installed

On every run, whatever the NVM group did, the script SHALL remove the `pnpm`, `pnpx`, `yarn` and `yarnpkg` links that corepack created in each nvm Node version's `bin` directory, once the standalone pnpm (`~/Library/pnpm/bin/pnpm`) is installed. It SHALL remove only links that point into corepack, log each one it removes, and leave the `corepack` executable in place. An active Node version's shim would otherwise outrank the standalone pnpm on `PATH`.

#### Scenario: Shims removed once the standalone pnpm is installed

- **WHEN** `~/Library/pnpm/bin/pnpm` is executable
- **AND** a Node version under `$NVM_DIR/versions/node` has `pnpm`, `pnpx`, `yarn` and `yarnpkg` links pointing into corepack
- **THEN** those four links are removed and each removal is logged
- **AND** that version's `corepack`, `node`, `npm` and `npx` are left in place

#### Scenario: Shims kept while the standalone pnpm is missing

- **WHEN** `~/Library/pnpm/bin/pnpm` does not exist (declined or failed)
- **THEN** no corepack shim is removed

#### Scenario: A pnpm not created by corepack is left alone

- **WHEN** a Node version's `bin/pnpm` exists but does not point into corepack
- **THEN** it is not removed

#### Scenario: Retirement runs when the NVM group is skipped

- **WHEN** the NVM group reports `3/3 installed` or the user declines it
- **AND** the standalone pnpm is installed and a corepack shim exists
- **THEN** the shim is still removed

#### Scenario: Nothing to retire

- **WHEN** no Node version has a corepack shim, or `$NVM_DIR/versions/node` does not exist
- **THEN** the step removes nothing, logs nothing and does not fail

### Requirement: Pinned Node version is installed and set as nvm's default

The script SHALL pin one Node version in `NODE_VERSION` (`26.13.1` at this change), bumped by hand. After NVM is available it SHALL source `$NVM_DIR/nvm.sh`, run `nvm install` for that version when it is not installed, and `nvm alias default` to it when the `default` alias differs, then activate nvm's default for the groups that follow. It SHALL uninstall no Node version.

#### Scenario: Fresh setup

- **WHEN** NVM is available and no Node versions are installed
- **THEN** `nvm install 26.13.1` and `nvm alias default 26.13.1` run

#### Scenario: Other Node versions already installed

- **WHEN** Node `v24.18.0` is installed, `26.13.1` is not, and the `default` alias is `24.18.0`
- **THEN** `26.13.1` is installed and becomes the `default` alias
- **AND** `v24.18.0` stays installed

#### Scenario: Only the alias differs

- **WHEN** `26.13.1` is installed and the `default` alias is `lts/*`
- **THEN** `nvm alias default 26.13.1` runs and `nvm install` does not

#### Scenario: Install fails

- **WHEN** `nvm install 26.13.1` fails
- **THEN** an error is logged and the `default` alias is left unchanged
