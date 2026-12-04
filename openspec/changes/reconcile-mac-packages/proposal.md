# Proposal

## Why

The work Mac had 21 formulae and 8 casks installed on request that the repo did not declare
(inventory of 2026-12-04, agentic-task-3x6d.2). A new work Mac would not get the ones in use, and
the freeze did not cover them. Each package was decided in the Inbox: the ones kept are declared
here, keyed on the machine type so the Intel personal Mac does not compile work tools from source.
The same review dropped two declarations that are installed on neither Mac.

## What Changes

- Declare packages for the `work` machine type only, rendered only when `machineType` is `work`:
    - Formulae, frozen: `act`, `elva-labs/elva/awsesh`, `avivsinai/tap/bitbucket-cli`, `cocoapods`,
      `commitizen`, `mongosh`, `watchman`, with taps `elva-labs/elva`, `avivsinai/tap` and
      `clawscli/tap`.
    - CLI casks, frozen: `azure-cli`, `clawscli/tap/claws`, `zulu@17`.
    - App cask, unfrozen: `libreoffice`.
    - `twg` (Atlassian Teamwork Graph CLI), through its official installer: it upgrades with
      `twg upgrade` and stays outside the freeze.
- Declare `openusage` (app cask, unfrozen) for every host.
- `act` was first chosen for every host. On the Intel it also needed a Go source build, so it
  stays on `work` only (Inbox, 2026-12-04); agentic-task-xoqw decides where it belongs.
- A frozen package declared only for `work` takes its reference version from the work Mac. Every
  other frozen package keeps the Intel personal Mac as its reference host.
- Remove the `conductor` cask and its `arm64` guard, and the Perplexity Mac App Store app. Neither
  is installed on either Mac. A host that has them keeps them, unmanaged.

## Capabilities

### New Capabilities

- `twg-install`: work machines install the Teamwork Graph CLI with its official installer, outside
  the brew freeze.

### Modified Capabilities

- `brew-version-pins`: a frozen package's reference host depends on its machine type, and a
  work-only package's version row renders only for `work`.
- `cli-tool-expansion`: work machines add their own formulae, CLI casks and taps; `BREW_TAPS`
  gains the work taps on `work` renders. The shared `BREW_PACKAGES` keeps its 32 entries.
- `gui-app-install`: the core cask set drops `conductor`, adds `openusage` on every host and
  `libreoffice` on `work` only.
- `agent-manager`: the Conductor cask requirement is removed.
- `appstore-install`: Mela is the only Mac App Store app.
- `fzf-cask-picker`: the Mac App Store prompt examples follow the one-app list.
- `claude-code-plugins`: OpenUsage, which the autonomous plugin needs, comes from the core cask
  group instead of a manual install.

## Impact

- `run_onchange_install-packages.sh.tmpl`: machine-type guards in the brew arrays, a twg step, the
  conductor and Perplexity rows removed, the non-macOS tool list.
- `tests/brew-freeze.test.ts` and `tests/install-script.test.ts`: render the template per machine
  type instead of reading raw arrays.
- `GLOSSARY.md`: Reference host and Reference version (already updated in this branch).
- `README.md` and `docs/manual.html`.
- Hosts: the work Mac upgrades its work-only packages before they are frozen; the Intel already
  had the OpenUsage app, installed outside brew.
