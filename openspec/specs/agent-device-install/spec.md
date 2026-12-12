# agent-device-install Specification

## Purpose
Provision agent-device, the CLI that lets coding agents drive the iOS Simulator and the Android emulator, at a version pinned in the repository, together with its single upstream agent skill, and warn when the selected Xcode cannot run iOS automation.

## Requirements

### Requirement: agent-device CLI is installed globally at the repository pin

On macOS, `run_onchange_install-packages.sh.tmpl` SHALL install agent-device with `npm install -g agent-device@<pin>`, where `<pin>` is an exact version written once in the script. The step SHALL sit after the fallow group and SHALL run only after a `confirm` prompt. It SHALL NOT install `@latest` or a range.

#### Scenario: Fresh machine

- **WHEN** the install script runs on macOS with `node` and `npm` on PATH and no `agent-device` on PATH
- **AND** the user confirms the agent-device prompt
- **THEN** `npm install -g agent-device@<pin>` runs with the pinned exact version

#### Scenario: User declines

- **WHEN** `agent-device` is missing and the user declines the prompt
- **THEN** no npm install runs and the script continues with the next group

### Requirement: agent-device version drift offers a reinstall of the pin

When `agent-device` is on PATH, the step SHALL compare `agent-device --version` with the pin. A match SHALL skip with an info line and no prompt. A difference SHALL show both versions and, after a `confirm`, run `npm install -g agent-device@<pin>`.

#### Scenario: Installed version matches the pin

- **WHEN** `agent-device --version` prints the pinned version
- **THEN** the step reports it as installed, asks nothing and runs no npm command

#### Scenario: Installed version differs from the pin

- **WHEN** `agent-device --version` prints a version other than the pin
- **AND** the user confirms the reinstall prompt, which names the installed and the pinned version
- **THEN** `npm install -g agent-device@<pin>` runs

#### Scenario: User declines the reinstall

- **WHEN** the installed version differs from the pin and the user declines
- **THEN** no npm command runs and the installed version stays

### Requirement: agent-device install runs on every machine type

The agent-device step SHALL NOT depend on `machineType`: it SHALL render identically for `personal` and `work`.

#### Scenario: Both machine types render the step

- **WHEN** the install script is rendered for `darwin` with `machineType` `personal` and with `work`
- **THEN** both renders contain the same agent-device step

### Requirement: agent-device step failures do not abort the script

The step SHALL skip with a warning when `node` or `npm` is not on PATH. A failing `npm install` SHALL be logged as an error, SHALL increment the error counter and SHALL NOT stop the script.

#### Scenario: Node unavailable

- **WHEN** `node` or `npm` is not on PATH
- **THEN** the step warns, asks nothing, runs no npm command and the script continues

#### Scenario: npm install fails

- **WHEN** `npm install -g agent-device@<pin>` exits non-zero
- **THEN** an error naming agent-device is logged, the error counter grows by one and later groups still run

### Requirement: Only the upstream agent-device skill is installed globally

The skills.sh group SHALL install the `agent-device` skill from `callstack/agent-device` with `-g` and `--agent claude-code opencode junie codex`, through the group's shared helper, confirm and skip check. It SHALL NOT install the `android-emulator`, `ios-simulator` or `dogfood` skills from that repository.

#### Scenario: Skill installed for four agents

- **WHEN** the user confirms the skills.sh group and `npx` is available
- **THEN** `npx -y skills add callstack/agent-device --skill agent-device -g -y --agent claude-code opencode junie codex` runs unless the cached list already covers all four agents

#### Scenario: Other upstream skills are absent

- **WHEN** the install script is rendered for any host
- **THEN** no skills.sh call names `android-emulator`, `ios-simulator` or `dogfood`

### Requirement: agent-device is not registered as an MCP server

No client configuration or install step SHALL register `agent-device mcp` for Claude Code, Codex, OpenCode or Junie.

#### Scenario: No MCP registration anywhere

- **WHEN** the install script, `.mcp.json`, `opencode.json`, the managed OpenCode and Junie configs and the Codex MCP rows are inspected
- **THEN** none of them names an agent-device MCP server

### Requirement: agent-device updates only through the repository pin

agent-device SHALL be repo-pinned: `update-extra` SHALL have no agent-device step, and no managed file SHALL set `AGENT_DEVICE_NO_UPDATE_NOTIFIER`.

#### Scenario: update-extra leaves agent-device alone

- **WHEN** the `update-extra` function in `dot_zshrc.tmpl` is inspected
- **THEN** none of its steps names agent-device

#### Scenario: Update notifier stays on

- **WHEN** the repository's managed files are searched
- **THEN** none sets `AGENT_DEVICE_NO_UPDATE_NOTIFIER`

### Requirement: Install script warns when no Xcode is selected

On macOS the install script SHALL warn when `xcode-select -p` fails or prints a path that is not inside an `.app` bundle whose name starts with `Xcode`. The warning SHALL print `sudo xcode-select -s /Applications/Xcode.app/Contents/Developer` and `sudo xcodebuild -runFirstLaunch`. The script SHALL NOT run `sudo`, `xcode-select -s` or `xcodebuild`, and the warning SHALL NOT count as an error.

#### Scenario: Command Line Tools selected

- **WHEN** `xcode-select -p` prints `/Library/Developer/CommandLineTools`
- **THEN** the script warns with both commands, runs neither, and the error counter is unchanged

#### Scenario: Xcode selected

- **WHEN** `xcode-select -p` prints `/Applications/Xcode.app/Contents/Developer` or `/Applications/Xcode-beta.app/Contents/Developer`
- **THEN** no Xcode warning is printed

#### Scenario: xcode-select fails

- **WHEN** `xcode-select -p` exits non-zero
- **THEN** the script prints the same warning and continues

### Requirement: Non-macOS manual instructions include agent-device

The non-macOS branch SHALL print the pinned `npm install -g agent-device@<pin>` line and the agent-device skills.sh line, with the same agents as the macOS path, in its manual-instructions block.

#### Scenario: Linux render

- **WHEN** the install script is rendered for `linux`
- **THEN** its manual-instructions block contains both lines, with the same pin as the macOS step
