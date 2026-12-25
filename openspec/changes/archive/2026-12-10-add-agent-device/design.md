# Design

## Context

See `proposal.md` for the motivation. The task's definition (beads:agentic-task-nona) settled scope and the main decisions; this file records how they map onto the repository and what this proposal assumed where the definition left gaps.

Relevant current state:

- `run_onchange_install-packages.sh.tmpl` installs Node through nvm (Group 6), then fallow with `npm install -g` (Group 6.5). Groups follow a pre-check + `confirm` pattern; `warn` does not count errors, `error` does. The macOS part sits inside `{{ if eq .chezmoi.os "darwin" }}`; the `else` branch prints manual instructions.
- The skills.sh group (Group 9) installs through `install_skill <repo> <name> [agents]`, which already skips a skill only when the cached `skills list -g --json` covers every requested agent.
- The install script has no `machineType` conditional; it renders the same for `personal` and `work`.
- `renovate.json` already has an install-script manager, but its regex needs a `:` before the package (`:<pkg>@<ver>`, the MCP rows).
- `agent-device --version` prints the bare version (`0.21.44`). The package needs Node `>=22.12`.
- The `android-studio` cask installs `/Applications/Android Studio.app` and has `auto_updates true`.

## Goals / Non-Goals

**Goals:**

- One place holds the agent-device version; Renovate bumps it and the install script enforces it on every re-run.
- Every new behaviour is testable from a render, without `chezmoi apply`.

**Non-Goals:**

- Checking the Node version against `>=22.12` in the script. The requirement is documented (README/manual); the nvm group installs LTS only on a machine with no Node and does not upgrade an existing one. npm warns on an engine mismatch.
- A Linux Android environment in `dot_zshrc.tmpl`.

## Decisions

### 1. The pin is one variable above the OS branch

`AGENT_DEVICE_SPEC="agent-device@<version>"` is defined once, before `{{ if eq .chezmoi.os "darwin" }}`. The macOS step installs `"$AGENT_DEVICE_SPEC"` and compares `"${AGENT_DEVICE_SPEC##*@}"` with `agent-device --version`. The non-macOS block prints the same variable.

Why: one literal for Renovate to rewrite and for tests to read, and the Linux instructions cannot drift. Alternative: a version-only variable with a `# renovate:` comment. Rejected because the definition names the `agent-device@<version>` shape, and the shape is self-describing.

### 2. A dedicated Renovate manager keyed on the package name

`managerFilePatterns` `/^run_onchange_install-packages\\.sh\\.tmpl$/`, `matchStrings` `"agent-device@(?<currentValue>[^"\\s]+)"`, `depNameTemplate` `agent-device`, `datasourceTemplate` `npm`. No package rule: the default patch/minor/major schedules and release ages apply.

Alternative: widen the existing `:<pkg>@<ver>` regex. Rejected: it would start matching other `@` strings in a 2,600-line script.

### 3. agent-device group after fallow, Xcode check after it

New Group 6.7, after fallow and the Greptile CLI (Group 6.6); it needs npm:

1. No `node`/`npm`: `warn`, skip.
2. No `agent-device` on PATH: `confirm` "Install agent-device <version> globally via npm?" then `npm install -g "$AGENT_DEVICE_SPEC"`.
3. `agent-device --version` (first line, trimmed) equals the pin: `info`, skip.
4. Otherwise: `confirm` "Reinstall agent-device <pin> (installed: <found>)?" then the same install. A `--version` that fails or prints nothing counts as drift and shows `unknown`.

npm failure: `error` (counted), continue.

Then Group 6.8, the Xcode check, which runs whether or not the user confirmed agent-device: `xcode-select -p`; a non-zero exit, or a path not ending in `/Contents/Developer` inside an `.app` bundle whose own name matches `Xcode*.app`, prints a `warn` with the two `sudo` commands. The bundle name `Xcode*.app` accepts `Xcode-beta.app` and versioned names such as `Xcode-27.0.app`.

Why a separate group: the warning matters for any iOS work, not only agent-device, and keeping it out of the confirm branches makes it testable on its own.

### 4. Skill row next to the other four-agent rows

`install_skill "callstack/agent-device" "agent-device" "claude-code opencode junie codex"` after the greptile rows. The non-macOS list gets the matching `npx -y skills add callstack/agent-device --skill agent-device -g -y --agent claude-code opencode junie codex` line.

### 5. Android environment in the macOS zshrc

A `{{ if eq .chezmoi.os "darwin" -}}` block (trims the newline after the opening tag) right after the pnpm block:

```zsh
export ANDROID_HOME="$HOME/Library/Android/sdk"
export PATH="$PATH:$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator"
_studio_jbr="/Applications/Android Studio.app/Contents/jbr/Contents/Home"
[ -d "$_studio_jbr" ] && export JAVA_HOME="$_studio_jbr"
unset _studio_jbr
```

Appended, not prepended: SDK tools must not shadow Homebrew or nvm binaries. `$HOME` rather than a rendered home path, as the definition states. A project's mise or direnv environment sets `JAVA_HOME` after the shell starts, so it still wins.

### 6. Cask row

`"android-studio|Android Studio|Dev|Android IDE and SDK manager"` after `dbeaver-community`. No `BREW_VERSIONS` row: GUI casks are outside the freeze, and the cask updates itself.

### 7. Tests

- `tests/agent-device.test.ts` (new): renders the install script with `chezmoi execute-template` (same helper shape as `tests/install-script.test.ts`), slices Groups 6.7 and 6.8 by their names, and runs them with stub `node`, `npm`, `agent-device` and `xcode-select` on PATH and a stub `confirm`. Covers: missing → install, match → skip, drift → reinstall, drift declined, node missing, npm failure counted, CLT path warns, Xcode and Xcode-beta silent, `xcode-select` failing warns, no `sudo` invoked. Static checks: `personal` and `work` renders identical, the skill row and its absence of the other three skills, the Linux lines, no `agent-device` in `update-extra`, no `AGENT_DEVICE_NO_UPDATE_NOTIFIER` and no `agent-device mcp` in the repository's managed files. The Renovate regex from `renovate.json` is applied in JS to the script and must yield exactly the pin, and the existing install-script regex must not match it.
- The zshrc block: render `dot_zshrc.tmpl` for `darwin` and `linux`, extract the block and source it in `zsh -f` with a temp `HOME`; the JBR check is exercised by pointing the test at a path that does not exist (the real path is asserted literally).
- `tests/install-script.test.ts`: core cask counts become 23 (`personal`) and 24 (`work`) on both architectures.
- `renovate-config-validator` runs through the `bunx --package renovate@<ver>` pin (lint-staged and CI), already at `44.239.1` on `main` (see Implementation deviations).

## Assumptions

Made without a human (AFK); each is reversible in review.

1. The pin is `0.21.44`, the newest stable release at proposal time (published 2026-11-26, past the 3-day patch age). Implementation re-checks `npm view agent-device version` and keeps `0.21.44` unless a newer stable release is at least 3 days old.
2. The Xcode warning accepts any bundle named `Xcode*.app`, so Xcode-beta and versioned installs do not warn.
3. A failing or empty `agent-device --version` is treated as drift, so the user is offered a reinstall instead of a silent skip.
4. The Xcode check is its own group and runs even when the agent-device prompt is declined.
5. The non-macOS manual block gets the npm and skill lines, matching how every other skill and global tool is listed there.
6. No Node-version guard beyond "node and npm on PATH".
7. Docs placement: a new manual section for agent-device and the Android/Xcode steps next to the fallow section, the cask in the manual's app list, a README "What's Included" row and an unnumbered Setup paragraph for the manual steps. The `update-manual` and `update-readme` skills decide the exact spots.
8. The `classify-tool-updates` skill classifies agent-device as repo-pinned, so it proposes no `update-extra` edit; implementation runs it to confirm.
9. The `gui-app-install` delta copies the core cask requirement whole and changes only the list and the counts. That requirement's text was already over OpenSpec's 500-character guideline, so `openspec validate --strict` warns on it. OpenSpec's rule is to keep a MODIFIED block whole and split it only in a change made for that, so this change does not split it. CI runs the non-strict form, which passes.

## Implementation deviations

Decided during implementation (AFK); each is reversible in review.

1. The version comparison uses `${AGENT_DEVICE_SPEC##*@}`, not `${AGENT_DEVICE_SPEC#agent-device@}`. The latter's text `agent-device@}"` matches the Renovate regex a second time (`currentValue` `}`), and task 2.1 requires exactly one match.
2. The Renovate validator pin in `lint-staged.config.ts` and `.github/workflows/renovate-config-validator.yml` was already bumped from `43.227.0` to `44.239.1` on `main` before the merge base; this change carries no validator bump. `main` had failed it: Renovate's own config migration (#259) wrote `dependencyDashboard` as an object, which 43.227.0 rejects, and the pre-commit hook blocked any `renovate.json` commit. 44.239.1 is the newest release past the 14-day minimum age and accepts it.
3. The README manual steps are an unnumbered paragraph after the Setup list, not a fifth step: `tests/claude-swap.test.ts` requires the Setup overview to keep four numbered steps.
4. Task 1.1 kept the pin at `0.21.44`: on 2026-11-29 it is still npm's `latest`; newer versions are nightlies only.
5. Task 5.2: `classify-tool-updates` classified agent-device as repo-pinned and proposed no `update-extra` edit.
6. The agent-device and Xcode groups are 6.7 and 6.8, not 6.6 and 6.7: `main`'s Greptile CLI took 6.6 while this change was open (merge of `main` during verify). Tests slice on group names, not bare numbers.
7. `main` replaced the core cask requirement with "The core cask set depends on the machine type" (no `conductor`, `openusage` added, `libreoffice` on `work`) while this change was open. The `gui-app-install` delta now modifies that requirement: 23 core rows on both architectures, 24 on `work`.

## Risks / Trade-offs

- [`run_onchange_` re-runs the whole install script on each Renovate bump] → Accepted: every group skips what is present, and the agent-device prompt only appears on drift.
- [Studio's wizard has not run, so `ANDROID_HOME` points at a missing directory] → Harmless for the shell; the manual lists the wizard as a step and agent-device's `doctor` reports it.
- [An Intel Mac gets the `android-studio` cask too] → The cask ships both architectures; the emulator is slower on Intel, which is the user's call at the core cask prompt.
- [A user runs `npm install -g agent-device@latest` as the notifier suggests] → The next script run sees the drift and offers the pin back.

## Migration Plan

Merge, then `chezmoi update` on each Mac: the script re-runs, offers agent-device, the skill and the cask, and may print the Xcode warning. Then the manual steps from the manual: run the Studio wizard, create an AVD, select Xcode if warned, run `agent-device doctor`. Rollback is a revert; an installed CLI, skill or app stays until removed by hand.
