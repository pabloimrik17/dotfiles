# Proposal

## Why

Group 10 (Runtimes) of the 2026-12 brew cycle (agentic-task-3x6d). Both hosts run a uv older than
0.13.4, which removes a compromised root certificate from uv's built-in store (GHSA-hq85). mise runs
the git hooks and CI of dotfiles and five other repos but is undeclared: Homebrew 2026.10.17 on the
Intel Mac, a self-updating installer copy of 2026.10.10 on the work Mac, 2026.11.8 pinned by hand in
CI. It enters the freeze (rule R1).

## What Changes

- Upgrade on both hosts, Intel first (two Rust source builds there): uv 0.12.13/0.12.15 → 0.13.13,
  mise 2026.10.17/2026.10.10 → 2026.12.5. Both candidates are past the snapshot (0.13.12, 2026.12.2).
- Work Mac: mise moves to the Homebrew formula and `~/.local/bin/mise` is removed.
- mise enters the freeze like chezmoi: `BREW_PACKAGES`, the "CLI tools:" lines and a `BREW_VERSIONS`
  row. The uv row moves.
- dotfiles CI installs the frozen mise, moved by hand with its row, through mise-action v5.6.0, and
  runs `mise lock --check`.
- **BREAKING** `mise.lock` moves to format 5 and `min_version` to 2026.11.15, the first release that
  reads it. An older mise stops at `min_version` and can no longer run the hooks.
- Host steps: `mise trust` in the dotfiles main checkout, `uv python upgrade` on both hosts,
  `uv cache prune` on the Intel Mac.
- Only if the apply's check shows a hook rewriting `mise.lock`: `MISE_LOCKED=1` in the hooks of the
  repos whose lock changes, merged before the work Mac upgrades where it can be.
- Not adopted: uv's prebuilt Intel binary, `uv tool audit`, a uv pin in CI, `enable_backends`,
  `paranoid`, turning off the versions host, `mise hook-env`/`mise lsp`, jactionlint. Beads tasks:
  `tool-install-locks`, declared `[skills]`, `mise audit`, the DATF and monolab CI moves, and
  keep-or-remove for the undeclared uv tools.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `brew-version-pins`: mise is frozen as a declared package.
- `cve-gate`: the minimum mise version follows the lock format; CI runs the frozen mise and checks
  `mise.lock` against `mise.toml`.

## Impact

- dotfiles: `run_onchange_install-packages.sh.tmpl`, `.chezmoitemplates/brew-versions`, `mise.toml`,
  `mise.lock`, `.github/workflows/ci.yml`, `.github/workflows/pullfrog.yml`,
  `.github/workflows/workflow-audit.yml`, `.github/actions/osv-scan/action.yml`, `tests/install-script.test.ts`, a new CI test,
  `README.md`, `docs/manual.html`.
- Host config: `~/.local/bin/mise` leaves the work Mac; a trust record for each dotfiles main
  checkout; uv-managed Pythons move to their latest patch; the uv cache is pruned on the Intel Mac.
- Intel Mac: uv and mise build from source; rust 1.99.1 meets both minimums (1.98, 1.97).
- DATF, monolab, agentic-task, knowledge and the work repos agent-plugins and smile: nothing unless
  the lock check fails. Their CI moves are Beads tasks (agentic-task-qaz8, -wkzv, -5u5t,
  -e8mj, -u7v4).
- agentic-task: `README.md:217-220` (mise trust) corrected; Beads tasks agentic-task-tir8, -yucw,
  -7b4a, -1x74, -amsj, -d4nx and the five CI moves; memory `mise-trust-auto` updated. knowledge: none.
