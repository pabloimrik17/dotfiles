# Proposal

## Why

Group 1 (Tracker) of the 2026-12 brew cycle (agentic-task-3x6d). Both Macs run beads 1.3.0, held
since 1.2.2, and an undeclared dolt 2.3.x. The hold's exit condition is met: the shared store is at
schema v66 and beads 1.3.4 tops out at migration 66. beads 1.3.2–1.3.4 fix two command-execution
holes, a `bd doctor --fix` that can overwrite a server database, and a blocked-flag bug that only a
Dolt server at 2.4.0 or later lets us repair.

## What Changes

- Lift the beads hold: `BREW_HOLDS` becomes empty and beads returns to the freeze.
- Upgrade beads 1.3.0 → 1.3.4 and dolt 2.3.4/2.3.5 → 2.8.0 on both hosts. `icu4c@79` comes in as a
  transitive formula on the Intel Mac (the work Mac already has 79.1).
- dolt enters the freeze: declared in `BREW_PACKAGES` with a `BREW_VERSIONS` row.
- `dot_zshrc.tmpl` exports `DOLT_DISABLE_VERSION_CHECKS=true`: a frozen dolt would otherwise warn
  about a newer release on every `dolt version`, after a network call.
- Run `bd recompute-blocked` once after both hosts serve the store with dolt 2.8.0.
- Two stacked PRs (`gh stack`): the first lifts the hold before any upgrade, the second declares
  dolt and records the installed versions after both hosts are upgraded.
- Not changed: no schema migration, no change to hooks, plugin settings or `~/.config/bd`.

The review ran against dolt 2.8.0, not the snapshot's 2.7.9: homebrew-core moved on 2026-12-05.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `brew-version-pins`: the requirement that holds beads is removed; two new requirements freeze dolt
  as a declared package and silence its release check.
- `claude-hooks`: "bd CLI is installed via brew" drops the hold clause.

## Impact

- `.chezmoitemplates/brew-holds`, `.chezmoitemplates/brew-versions`,
  `run_onchange_install-packages.sh.tmpl` (`BREW_PACKAGES`), `dot_zshrc.tmpl`.
- Tests: `tests/brew-holds.test.ts` and `tests/install-script.test.ts` assert that `BREW_HOLDS`
  has at least one entry.
- Docs: `docs/manual.html` and `README.md` where they describe holds and the package list.
- Both hosts: the bd Dolt server stops and restarts on new binaries; the Intel Mac compiles
  `icu4c@79`, dolt and beads.
- agentic-task: nothing breaks. Two follow-up tasks cover the `bd compact`/`bd flatten` rule and the
  `bd doctor` cleanup.
- DATF, monolab: no impact found.
