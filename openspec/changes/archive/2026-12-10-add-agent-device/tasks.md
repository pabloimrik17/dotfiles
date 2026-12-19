# Tasks

Load `experiments:writing-comments` before writing or editing any code comment (AGENTS.md). Load `superpowers:test-driven-development` for the tests: each group writes its failing test first.

## 1. agent-device CLI and Xcode warning

- [x] 1.1 Re-check the pin: `npm view agent-device version` and `npm view agent-device time --json`. Keep `0.21.44` unless a newer stable release is at least 3 days old (design, assumption 1). Verify: the chosen version is recorded in the PR description.
- [x] 1.2 Write `tests/agent-device.test.ts` for the install step and the Xcode warning (design decision 7): render the script for `darwin`, slice Groups 6.7 and 6.8 by name, run them with stub `node`, `npm`, `agent-device`, `xcode-select` and `confirm`. Cover every scenario of the `agent-device-install` requirements on the CLI, drift, machine types, failures and the Xcode warning, including that no `sudo` runs and that the warning leaves the error count unchanged. Verify: `bun test tests/agent-device.test.ts` fails because the groups do not exist yet.
- [x] 1.3 In `run_onchange_install-packages.sh.tmpl`, add `AGENT_DEVICE_SPEC="agent-device@<pin>"` above `{{ if eq .chezmoi.os "darwin" }}`, Group 6.7 after fallow and the Greptile CLI (6.6), and Group 6.8 after it (design decisions 1 and 3). Verify: `bun test tests/agent-device.test.ts` passes, and the `darwin` render passes `bash -n` (`bun test tests/install-script.test.ts`) and `shellcheck` if installed.
- [x] 1.4 Add the pinned `npm install -g "$AGENT_DEVICE_SPEC"` line to the non-macOS manual-instructions block. Verify: a test in `tests/agent-device.test.ts` finds the line in the `linux` render with the same pin, and the `linux` render passes `bash -n`.

## 2. Renovate pin tracking

- [x] 2.1 Add a test to `tests/agent-device.test.ts` that reads `renovate.json`, applies the new manager's `matchStrings` to the install script and expects exactly one match with `currentValue` equal to the pin, and that the existing `:<pkg>@<ver>` manager extracts nothing named `agent-device`. Verify: it fails before the manager exists.
- [x] 2.2 Add the custom manager to `renovate.json` (design decision 2). Verify: the test passes, and `bunx --package renovate@<version in lint-staged.config.ts> renovate-config-validator renovate.json` exits 0.

## 3. agent-device skill

- [x] 3.1 Add tests: the `darwin` render calls `install_skill "callstack/agent-device" "agent-device" "claude-code opencode junie codex"`; no render names `android-emulator`, `ios-simulator` or `dogfood`; the `linux` render prints `npx -y skills add callstack/agent-device --skill agent-device -g -y --agent claude-code opencode junie codex`. Verify: they fail first.
- [x] 3.2 Add the `install_skill` row after the greptile rows and the matching non-macOS line (design decision 4). Verify: the tests pass.

## 4. Android Studio cask and shell environment

- [x] 4.1 In `tests/install-script.test.ts`, change the core cask counts to 23 (`personal`) and 24 (`work`), and add a test for the `android-studio|Android Studio|Dev|` row after `dbeaver-community` with no `BREW_VERSIONS` or `BREW_HOLDS` entry. Verify: they fail first.
- [x] 4.2 Add `"android-studio|Android Studio|Dev|Android IDE and SDK manager"` to `ALL_CASKS` after `dbeaver-community` (design decision 6). Verify: `bun test tests/install-script.test.ts` passes.
- [x] 4.3 Add zshrc tests (in `tests/agent-device.test.ts`): render `dot_zshrc.tmpl` for `darwin` and `linux` with `chezmoi execute-template`; extract the Android block from the `darwin` render and source it in `zsh -f` with a temp `HOME`, once with the JBR path replaced by an existing temp directory and once by a missing one; assert `ANDROID_HOME`, the PATH tail and `JAVA_HOME` per the `zsh-config` scenarios; assert the literal JBR path in the block and no `ANDROID_HOME` in the `linux` render. Verify: they fail first.
- [x] 4.4 Add the macOS Android block to `dot_zshrc.tmpl` after the pnpm block (design decision 5). Verify: the zshrc tests and `bun test tests/agent-shell.test.ts` pass.

## 5. Boundaries

- [x] 5.1 Add static tests: `update-extra` in `dot_zshrc.tmpl` names no agent-device step; no tracked file outside `openspec/` sets `AGENT_DEVICE_NO_UPDATE_NOTIFIER`; the install script, `.mcp.json`, `opencode.json` and the managed OpenCode, Codex and Junie MCP configs name no `agent-device mcp` server. Verify: `bun test tests/agent-device.test.ts` passes.
- [x] 5.2 Run the `classify-tool-updates` skill for agent-device. Verify: it classifies the tool as repo-pinned and proposes no `update-extra` edit; record the outcome in the PR description.

## 6. Documentation

- [x] 6.1 Run the `update-manual` skill and update `docs/manual.html`: an agent-device section (what it does, `agent-device doctor`, `agent-device help workflow`, repo pin bumped by Renovate, skill only, no MCP), the `android-studio` cask, the Android environment, and the manual steps: Studio's first-run wizard, creating an AVD in Device Manager or with `avdmanager create avd`, `sudo xcode-select -s /Applications/Xcode.app/Contents/Developer` plus `sudo xcodebuild -runFirstLaunch` when warned, then `agent-device doctor`. Verify: every command named in this task appears in the manual, and the manual still renders (open the file).
- [x] 6.2 Run the `update-readme` skill and update `README.md`: a "What's Included" row for agent-device and the manual steps in Setup. Verify: `README.md` names agent-device, Android Studio and `agent-device doctor`.

## 7. Integration

- [x] 7.1 Run `bun test`, `bun run lint:oxfmt`, `bun run lint:fallow` and `openspec validate add-agent-device` (the CI form). Verify: all exit 0. `--strict` reports one warning, the length of the existing `gui-app-install` core cask requirement (design, assumption 9); any other strict finding is fixed.
- [x] 7.2 Render the install script for `darwin` `arm64`/`amd64` and `linux`, each with `machineType` `personal` and `work`. Verify: every render passes `bash -n`, and no `chezmoi apply` was run.

## Workflow follow-up

- After merge, run `chezmoi update` on each Mac, accept the agent-device, skill and cask prompts, run the Studio wizard, create an AVD, select Xcode if warned, and run `agent-device doctor`.
- Archive the change: `agent-device-install` becomes a main spec, and `gui-app-install`, `zsh-config` and `renovate-config` take their deltas.
