# Proposal

## Why

Coding agents cannot drive the iOS Simulator or the Android emulator from this setup. [agent-device](https://github.com/callstack/agent-device) (MIT) does it: it reads the accessibility tree, taps, types, takes screenshots and reads logs. The setup installs neither its CLI nor its skill, has no Android SDK, `ANDROID_HOME` or `adb` on PATH (Gradle and `expo run:android` need them too), and says nothing when `xcode-select` points at the Command Line Tools, where `simctl` is missing.

Tracked as beads:agentic-task-nona.

## What Changes

- `run_onchange_install-packages.sh.tmpl`, macOS:
  - A new group after fallow installs `agent-device` globally with npm at an exact pin, after a confirm, on both machine types. A different installed version offers a reinstall of the pin; a match skips.
  - A warning, never a command, when `xcode-select -p` is not inside an `Xcode*.app`. It prints `sudo xcode-select -s /Applications/Xcode.app/Contents/Developer` and `sudo xcodebuild -runFirstLaunch`.
  - The skills.sh group installs `agent-device` from `callstack/agent-device` for `claude-code opencode junie codex`. The other three upstream skills are not installed.
  - `ALL_CASKS` gains `android-studio|Android Studio|Dev|…`.
  - The non-macOS manual list gains the npm and skill lines.
- `renovate.json`: a regex custom manager bumps the `agent-device@<version>` pin.
- `dot_zshrc.tmpl`, macOS only: `ANDROID_HOME`, `platform-tools` and `emulator` on PATH, and `JAVA_HOME` set to Android Studio's JBR only when that directory exists.
- `docs/manual.html` and `README.md`: agent-device, the Android Studio cask, the Android environment and the manual steps (Studio wizard, AVD, Xcode selection, `agent-device doctor`).
- `tests/`: render-and-run tests for the new group, the warning, the cask row, the skill row, the zshrc block and the Renovate regex.
- Unchanged on purpose: `update-extra`, MCP registration in every client, the update notifier.

## Capabilities

### New Capabilities

- `agent-device-install`: provisioning the agent-device CLI at a repo pin and its single upstream skill, the Xcode selection warning, and the boundaries (no MCP, no `update-extra`, notifier untouched).

### Modified Capabilities

- `gui-app-install`: the core cask set gains `android-studio` (Dev), 23 rows on every architecture (24 on a `work` render, with `libreoffice`).
- `zsh-config`: adds the macOS Android SDK and Studio JBR environment.
- `renovate-config`: adds the custom manager for the agent-device pin.

## Impact

- **Files**: `run_onchange_install-packages.sh.tmpl`, `dot_zshrc.tmpl`, `renovate.json`, `docs/manual.html`, `README.md`, `tests/install-script.test.ts`, a new `tests/agent-device.test.ts`.
- **Dependencies**: `agent-device` from npm (needs Node 22.12+, documented in README/manual; the nvm group installs LTS only on a machine with no Node, it does not upgrade an existing one), the `android-studio` cask (large download, behind the core cask confirm).
- **Machines**: `run_onchange_` re-runs the install script once after merge; every Renovate bump of the pin re-runs it again.
- **Out of scope**: Maestro (agentic-task-sl6l), AVD creation and system images, `sdkmanager`/`android-commandlinetools`, `agent-device mcp`, a global agent rule, running `doctor`/`xcode-select -s`/`xcodebuild -runFirstLaunch`.
