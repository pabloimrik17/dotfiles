# Proposal

## Why

Group 2 (linear) of the 2026-12 brew cycle (agentic-task-3x6d). Both Macs run linear 2.6.0; the
tap serves 4.0.0. 3.0 is a rewrite in Rust that changes every `--json` list shape and rejects
`--limit 0`, so the DATF autonomous loop, the only consumer, cannot read Linear with it. The
checklist dotfiles keeps for raising the row covers 4 of the 13 commands DATF runs and would not
have caught either break.

## What Changes

- Upgrade `schpet/tap/linear` 2.6.0 → 4.0.0 on both hosts. The formula still unpacks a prebuilt
  tarball: no compile on the Intel Mac, no dependencies.
- **BREAKING** for DATF: the autonomous plugin moves to linear 4.0 output in its own release, with
  no support for 2.6.0. This is an exception to rule R3.2 of the epic, decided by the owner: DATF
  has one user. The loop is stopped on both hosts while linear and the plugin change.
- The triage checklist beside `BREW_PACKAGES` is replaced by one instruction: run a dry iteration
  of the autonomous loop with the candidate version.
- The `linear-cli-install` spec stops naming the version number; the `BREW_VERSIONS` row is the
  only place that holds it.
- `GLOSSARY.md` gains **Candidate version**.
- Not changed: authentication (same keyring entry, same `credentials.toml`), `BREW_TAPS`, the
  auth guidance apart from its mentions of 2.6.0.
- Not adopted here: `linear skill setup` (own task).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `linear-cli-install`: the declared version is no longer written in the spec; the triage
  checklist requirement is replaced by a dry loop iteration; wording moves from "pinned version" to
  "reference version".

## Impact

- `.chezmoitemplates/brew-versions`, `run_onchange_install-packages.sh.tmpl` (the comment above
  `BREW_PACKAGES`, the auth guidance), `docs/manual.html`, `GLOSSARY.md`.
- DATF (`plugins/autonomous`): parsers, fixtures, README and the `work-selection` spec, in its own
  task and release. It blocks the apply.
- Both hosts: linear upgraded, the autonomous plugin updated (the work Mac is at 2.8.0, the Intel
  Mac at 2.12.0), the loop stopped meanwhile.
- monolab, knowledge, agentic-task: no impact found.
