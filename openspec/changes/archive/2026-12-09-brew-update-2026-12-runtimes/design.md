# Design

## Context

See proposal.md for motivation. State read on 2026-12-09, nothing upgraded:

|      | Intel personal Mac (reference host)                | Work Mac (arm64, macOS 27.2.1)                                   | CI                                                         | Candidate  |
| ---- | -------------------------------------------------- | ---------------------------------------------------------------- | ---------------------------------------------------------- | ---------- |
| uv   | 0.12.13, source build, frozen                       | 0.12.15, bottle, frozen                                           | `brew install uv`, unpinned (0.13.10 on 2026-12-09)         | 0.13.13    |
| mise | 2026.10.17, source build, undeclared, not pinned    | 2026.10.10, installer copy in `~/.local/bin` (self-update), no formula | 2026.11.8 through mise-action v5.2.8 (DATF same; monolab 2026.11.2, v5.2.10) | 2026.12.5 |

- Nothing upstream is newer than the candidates. Neither formula has an x86_64 macOS bottle, so the
  Intel Mac builds both. Build dependencies are unchanged in the range and installed: uv needs
  pkgconf and rust (minimum 1.98), mise cmake, llvm, pkgconf and rust (minimum 1.97). rust is
  1.99.1; brew offers 1.100.1, which also has no Intel bottle. The work Mac pours bottles.
- uv in the repo: the claude-swap install (`uv tool install --managed-python --force`) and four
  `modify_` scripts that run `uv run --no-project --quiet python` (AoE config, OpenCode CLI config,
  Claude Code settings, Junie MCP). Only the Claude Code settings script has a test through real uv.
  Host tools outside the repo: claude-monitor (Intel), specify-cli (both), prek (work Mac).
- mise in the repo: the pre-commit and pre-push hooks run `mise x --` with auto-install on;
  `mise.toml` pins gitleaks and osv-scanner (zizmor, actionlint and shellcheck since #312, merged
  during the apply) and sets `min_version = "2026.10.0"`; `mise.lock` is format 3. No host activates mise in the shell or has a global mise config. Other consumers, all
  with `min_version = "2026.10.0"`:

  | Repo                       | Hosts     | Hooks run `mise x`        | `mise.lock` | CI mise, mise-action  |
  | -------------------------- | --------- | ------------------------- | ----------- | --------------------- |
  | DATF                       | both      | husky, lint-staged        | format 3    | 2026.11.8, v5.2.8     |
  | monolab (default `develop`) | both      | husky, lint-staged        | format 3    | 2026.11.2, v5.2.10    |
  | agentic-task               | both      | `.beads/hooks`            | format 3    | 2026.11.8, v5.2.8     |
  | knowledge                  | both      | none                      | format 3    | 2026.11.2, v5.2.10    |
  | agent-plugins (work)       | work Mac  | husky                     | format 3    | 2026.11.2, v5.2.10    |
  | smile (work)               | work Mac  | husky pre-push            | none        | none                  |
- Trust, checked on 2026.10.17 with an isolated `MISE_STATE_DIR`: once the main checkout is
  trusted, `mise ls` works in a linked worktree. The dotfiles main checkout is not trusted on the
  Intel Mac; the DATF and monolab ones are.
- The reports behind the dossier are in `evidence/`: `uv.md`, `mise-2026.10.11-2026.11.8.md`,
  `mise-2026.11.9-2026.12.5.md` (with the formula and mise-action), and `mise-verification.md`,
  which checks the breaking claims against mise's source at the tags. No candidate binary was run.

## Goals / Non-Goals

Goals:

- Both Macs on uv 0.13.13 and mise 2026.12.5 from Homebrew, pinned, with no drift warning.
- The hooks and dotfiles CI run the same mise and read the same lock format.

Non-Goals:

- The CI moves of the other repos (decision 10), unless decision 8 turns them into fixes.
- The undeclared uv tools (Beads agentic-task-tir8, -yucw, -7b4a) and the deferred candidates.

## Decisions

Taken in the grill of 2026-12-09 and recorded in the Inbox thread "Brew 2026-12 · Runtimes".

1. **The candidates are the current releases, not the snapshot's.** uv 0.13.13 and mise 2026.12.5
   were read in full; nothing past 0.13.12 or 2026.12.2 is breaking. Alternative: the snapshot
   versions and a second review at apply time (rule R3.1).
2. **The work Mac moves to the formula.** `brew install mise`, then remove `~/.local/bin/mise`.
   Left in place, that copy wins on PATH as a shadowed package the freeze neither pins nor reports.
   `~/.local/share/mise` and `~/.local/state/mise` are shared by both installs and stay.
   Alternative: keep the self-updating copy outside the freeze.
3. **mise enters the freeze like chezmoi.** Unpinned until the PR, it is upgraded with
   `brew upgrade mise`, not `brew-upgrade-pinned`. One PR after both hosts upgrade; nothing has
   to land before. Alternative: land the row first, then `brew-upgrade-pinned` (two PRs).
4. **dotfiles CI follows the mise row by hand.** Each cycle's PR moves the `version:` input of the
   four mise-action steps with the row; a test holds them equal. Renovate's
   `githubActionsVersions` preset matches only `*_VERSION:` keys with a `# renovate:` comment, and
   an automated bump would run CI ahead of the frozen hosts. mise-action moves to v5.6.0
   (`138657d3802327733c2c415677eb495ff96a46ca`): since v5.4.0 it runs the mise binary it verified.
5. **`mise.lock` moves to format 5; `min_version` to 2026.11.15.** Readers: 2026.10.x read up to
   format 3, 2026.11.1–11.14 up to 4, 2026.11.15 and later up to 5 (6 only with `[skills]`). A
   rewrite keeps a lock's format; only `mise lock --upgrade` raises it. When the PR merges every
   reader runs 2026.12.5, so the upgrade is safe and avoids the format 3 warnings due from
   2027-05-03. `min_version` is the format floor, not the freeze version, so it does not move each
   cycle. An older mise stops at it before reading the lock ("mise version 2026.11.15 is required";
   checked on 2026.10.17 against a format 5 lock). Alternative: stay on format 3 until a
   later task.
6. **CI runs `mise lock --check`.** Offline, in the `main` job after the install. It fails when a
   pin in `mise.toml` lacks a lock entry on any of the three platforms; the `--locked` install
   only notices a missing linux-x64 entry. A missing macOS entry would otherwise be added by a hook
   on a Mac and leave the worktree dirty.
7. **Trust the dotfiles main checkout once per host, after the upgrade.** `mise x` records trust for
   its worktree before reading the lock, with or without a TTY, so the hooks never need it and
   always install on the locked checksum, as CI does. Trusting the main checkout lets an agent's
   read-only commands (`mise ls`, `mise lock` after a pin bump) work in a fresh worktree. After the
   upgrade the record takes the path-bound format; older records lapse at 2027.11.0.
   Alternatives: `mise trust --worktrees` (same effect here); dropping `[settings]` so
   `mise.toml` needs no trust (loses `lockfile_platforms`).
8. **The lock-rewrite risk is checked, with the fallback chosen now.** Newer mise defaults to the
   `generate` lockfile mode (2026.10.19 per the notes, 2026.11.2 per the source; both hosts predate
   it): an install through `mise x` regenerates `mise.lock`. The source
   at 2026.12.5 writes it only when the bytes differ, so a complete lock stays untouched. The
   Intel Mac checks this in scratch clones of dotfiles, DATF, monolab, agentic-task and knowledge
   before the work Mac upgrades; the work Mac checks agent-plugins and smile after its upgrade,
   since only it holds them. If a lock changes, `MISE_LOCKED=1` joins the hooks of the affected
   repos: it stops install writes on 2026.10.x and 2026.12.5 alike. Personal repos merge it before
   the work Mac upgrades; a work repo's PR goes to the Inbox first. `tool_config.locked` exists only from 2026.11.10, so it would break the host not yet
   upgraded.
9. **uv changes no repo file beyond its row.** Python 3.15 becomes uv's default download, but
   discovery keeps the newest managed interpreter (3.14 on the Intel Mac), and CI already passes on
   0.13.10. Host steps: `uv python upgrade` on both hosts (managed CPython fixes arrive only
   through it; claude-swap follows the minor-version link), the first `chezmoi apply` online
   (the 0.13 cache format re-fetches the AoE `tomlkit`), then `uv cache prune` on the Intel Mac.
   Not adopted: uv's prebuilt Intel binary (it would leave the freeze, as the work Mac's mise
   does today), `uv tool audit`, a uv pin in CI (unpinned on purpose, as an early warning).
10. **Other repos.** Nothing in the repos of the Context table breaks unless decision 8's check
    fails; each keeps format 3 until its CI moves. Their CI moves, format 5 and `lock --check` are
    optional adoptions (rule R3.2) in Beads tasks blocked by agentic-task-3x6d.23: DATF
    (agentic-task-qaz8), monolab (-wkzv), agentic-task (-5u5t), knowledge (-e8mj) and
    agent-plugins (-u7v4). smile pins no mise version in CI.
11. **Candidates.** Beads tasks: uv `tool-install-locks` for claude-swap's floating dependencies
    (agentic-task-1x74), declared `[skills]` (agentic-task-amsj), `mise audit`
    (agentic-task-d4nx). Not adopted: `enable_backends`, `paranoid`, turning off the versions
    host, `mise hook-env`, `mise lsp`, jactionlint.
12. **Facts corrected outside the repo.** agentic-task `README.md:217-220` says `mise ls` refuses
    until `mise trust`; from 2026.11.15 a command typed at a terminal records trust itself. The
    Beads memory `mise-trust-auto` already carries the verified behaviour.
13. **Per host: uv, then mise; Intel first.** Checks after uv: `uv tool list`, `cswap --version`,
    and `chezmoi cat` of the four `uv run` targets hashed against a baseline. Checks after mise: the
    pinned tools run through `mise x` and `mise.lock` stays unchanged.

## Changelog dossier

Classes: adopt, simplify, remove a workaround, breaking, nothing to do. Sources are in `evidence/`.

### uv 0.12.13 → 0.13.13 (25 releases)

| Finding                                                                                          | Class                          | Lands in                 |
| ------------------------------------------------------------------------------------------------ | ------------------------------ | ------------------------ |
| 0.13.4: GHSA-hq85 (high), compromised root removed from the built-in CA store we use by default  | adopt: the upgrade             | the tool                 |
| 0.13.10: GHSA-vjvj (low), ZIP size differentials                                                 | adopt: arrives                 | the tool                 |
| Managed CPython rebuilds (OpenSSL 3.5.10, certifi, pip, zlib, Expat) need `uv python upgrade`     | adopt (decision 9)             | host config              |
| claude-monitor and specify-cli are tied to managed 3.11.14; specify-cli carries certifi 2025.10.5 | nothing to do here             | agentic-task (Beads)     |
| 0.13.0: Python 3.15 is the default download; hosts keep managed 3.14; CI green on 0.13.10        | nothing to do                  | —                        |
| 0.13.0: cache format change; dangling buckets                                                     | breaking, host steps (D9)      | host config              |
| 0.13.0: `tar-codec` archive backend; claude-swap's `rumps` sdist builds in CI                    | nothing to do                  | —                        |
| 0.12.14: exit codes reclassified; `--quiet` hides the managed-Python fallback warning             | nothing to do: we test 0/non-0 | —                        |
| `uv tool install --force`, tool receipts, cache and data paths, env vars we use                  | nothing to do: unchanged       | —                        |
| `tool-install-locks` (preview)                                                                   | candidate (decision 11)        | agentic-task (Beads)     |
| `uv tool audit` (preview), prebuilt Intel binary, uv pin in CI                                   | candidate, not adopted (D9)    | —                        |
| Formula: dependencies unchanged; MSRV 1.97 → 1.98; no x86_64 macOS bottle; arm64 Sonoma dropped  | breaking (build)               | Intel Mac                |

### mise 2026.10.10 → 2026.12.5 (37 releases; 2026.10.16 tagged, never published)

| Finding                                                                                              | Class                        | Lands in                 |
| ---------------------------------------------------------------------------------------------------- | ---------------------------- | ------------------------ |
| Lockfile formats 4 (11.1) and 5 (11.15), 6 with `[skills]` (12.3); older readers refuse newer formats | breaking (decision 5)        | dotfiles; DATF, monolab  |
| `generate` lockfile mode by default: installs regenerate `mise.lock`, written only on change        | breaking risk, checked (D8)  | hooks of three repos     |
| 11.10: `mise lock --check`                                                                            | adopt (decision 6)           | dotfiles CI; Beads       |
| Worktrees inherit the main checkout's trust; `mise x` writes a record per worktree                    | simplify (decision 7)        | host config              |
| 11.15: path-bound trust records; older records honoured until 2027.11.0                              | host step (decision 7)       | host config              |
| 11.15: a command typed at a terminal records trust                                                   | docs fix (decision 12)       | agentic-task             |
| 11.15: an untrusted lock no longer skips provenance; `mise x` trusts first; osv-scanner's recipe names no signer | nothing to do: verified | —                        |
| 12.2: Homebrew macOS builds use rustls and reach Sigstore                                            | adopt: arrives               | the tool                 |
| Security fixes 10.11–12.0 (trust narrowing, fail-closed checks, archive caps, credential redaction)  | adopt: arrives               | the tool                 |
| 11.7: no update notice or hints under `CLAUDECODE`                                                   | nothing to do: arrives       | —                        |
| `mise x` auto-install, `min_version` semantics, `.bun-version`, `lockfile_platforms`, our registry entries | nothing to do: unchanged | —                        |
| Removed `ubi:`, `env.mise.*`, `shorthands_file`; deprecated `MISE_USE_TOML=0`                      | nothing to do: unused        | —                        |
| 11.10: `tool_config.locked`; `MISE_LOCKED`                                                           | fallback only (decision 8)   | —                        |
| 11.15: `mise trust --worktrees`                                                                      | candidate, not adopted (D7)  | —                        |
| `mise audit` (11.12, SARIF 12.2); declared `[skills]` (12.3, experimental)                           | candidates (decision 11)     | agentic-task (Beads)     |
| `enable_backends`, `paranoid`, versions host, `hook-env`, `lsp`, jactionlint, Linux sandboxing      | candidate, not adopted       | —                        |
| Formula: dependencies unchanged; MSRV 1.95 → 1.97; self-update disabled; no x86_64 macOS bottle      | breaking (build)             | Intel Mac                |

### jdx/mise-action v5.2.8 → v5.6.0

| Finding                                                                       | Class              | Lands in                         |
| ----------------------------------------------------------------------------- | ------------------ | -------------------------------- |
| v5.4.0: runs the verified mise by absolute path, ahead of the shims directory | adopt (decision 4) | dotfiles CI; monolab most (cache) |
| v5.3.0 `mise_env`, v5.5.0 `min_version` input, v5.6.0 `cache_tasks`, fixes  | nothing to do      | —                                |

## Risks / Trade-offs

- [An Intel build pulls a toolchain upgrade, such as rust 1.100.1] → dry-run first; stop on rust,
  cmake, llvm, pkgconf or anything else, re-pin and ask (as in groups 6 and 7).
- [A hook rewrites `mise.lock` under 2026.12.5] → the Intel check runs before the work Mac;
  the `MISE_LOCKED=1` PRs merge first (decision 8).
- [Renovate bumps a `mise.toml` pin without the lock] → `mise lock --check` fails that PR
  (decision 6); a lock Renovate rewrites keeps its format.
- [The old `~/.local/bin/mise` keeps winning on the work Mac] → removed after `brew install`;
  `which -a mise` lists only the formula.
- [Format 5 reaches a reader older than 2026.11.15] → the PR merges only after both hosts upgrade
  and moves the CI pins in the same commit; the other repos stay on format 3 until their CI moves.
- [The first apply after uv runs offline] → the AoE script fails closed and leaves the target as
  it was; run it online.
- [An untested `modify_` script behaves differently under uv 0.13] → `chezmoi cat` hashes against
  the baseline on each host.
- [An Intel build fails] → stop before the work Mac and report in the thread (rule R4).

## Migration Plan

1. Intel: uv, then mise; the lock check; `mise trust` in the main checkout.
2. Work Mac: uv; `brew install mise`; the installer copy removed; `mise trust`.
3. One PR: rows, CI pins and mise-action, format 5, `min_version`, `mise lock --check`, tests,
   docs. It merges once CI is green.
4. `chezmoi update` on both hosts pins mise; no drift warning remains for the group.

Rollback: brew offers no older version (rule R8), so a failed upgrade stops the apply and is
reported. Before the PR merges, both hosts on 2026.12.5 still read the format 3 lock and CI's
2026.11.8 too. After it merges, a revert restores format 3, which 2026.12.5 reads.
