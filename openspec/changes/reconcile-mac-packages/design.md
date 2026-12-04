# Design

## Context

See proposal.md for why. What shapes the approach:

- The install script declares brew packages in flat arrays inside its macOS branch: `BREW_TAPS`,
  `BREW_PACKAGES`, `BREW_CLI_CASKS`, `BREW_VERSIONS`, `ALL_CASKS` and `MAS_APPS`. Its only
  render-time key today is `.chezmoi.arch`, for the `conductor` row.
- `machineType` lives in chezmoi data. Other templates read it as
  `get . "machineType" | default ""`, which renders a config that lacks it.
- The freeze reports a package without a row and a row without a package as errors, so a row must
  render exactly where its package does.
- `tests/brew-freeze.test.ts` reads raw arrays with `^NAME=\(([^)]*)\)`. A template guard contains `)`
  and ends that match early. `tests/install-script.test.ts` already renders the template through
  `chezmoi execute-template` with a machine-type override.
- Facts from 2026-12-04:
    - The work Mac (arm64) pours bottles.
    - The Intel builds every homebrew-core formula from source. It has Go, but no node, Python 3.14
      or Ruby.
    - `brew list --cask clawscli/tap/claws` resolves on the work Mac, and `brew list --pinned`
      prints short names.
    - `twg` came from Atlassian's installer into `~/.local/bin`. Its `com.atlassian.twg.upkeep`
      LaunchAgent refreshes the OAuth login and reports new versions; `twg upgrade` installs them.

## Goals / Non-Goals

**Goals:**

- Key declarations on the machine type inside the existing arrays.
- Keep the freeze invariants (one row per package, alphabetical rows) true in every render.

**Non-Goals:**

- A list of individual machines, and moving work-only packages to every host. Both wait for the Mac
  mini (agentic-task-2i0c).
- Personal-only lists, and re-keying packages that are already declared.
- Upgrading the shared frozen packages: the brew cycle's group applies do that.
- Uninstalling Conductor or Perplexity: neither is installed anywhere.

## Decisions

**D1. Guards sit inline, one per entry.** Each work-only entry stays where it would go anyway, and
each `BREW_VERSIONS` row stays in its alphabetical slot, wrapped in
`{{ if eq (get . "machineType" | default "") "work" }}…{{ end }}`.
Alternative: separate `WORK_*` arrays appended with `+=`. Rejected: the work render would lose the
alphabetical order of `BREW_VERSIONS`, and every reader of the arrays would need a second source.
A config without a machine type renders no work entries, so it never fails on them.

**D2. Tests render the template instead of reading it raw.** The freeze test renders for
`personal` and `work` and checks, in each render, that packages and rows match one to one and that
the rows are sorted. The install-script tests add machine-type renders:
- cask counts: 22 core rows on both architectures, 23 on `work`;
- `BREW_TAPS`, `BREW_PACKAGES`, the new `pkg_bin` arms and the twg step;
- `bash -n` on each render.

**D3. claws is listed qualified.** `clawscli/tap/claws` goes in `BREW_CLI_CASKS` and `clawscli/tap` in
`BREW_TAPS`, so the tap is trusted before the install. The freeze already pins by short name
(`${pkg##*/}`), as it does for qualified formulae.

**D4. twg uses its official installer (user decision, 2026-12-04).** A new step after Group 1.5,
where `~/.local/bin` is already on `PATH`, so the installer leaves `~/.zshrc` alone. It skips when
`twg` is on `PATH`. Otherwise it runs `curl -fsSL --retry 2 https://teamwork-graph.atlassian.com/cli/install | bash`
interactively, and the installer handles consent, login and agent skills itself.
Alternative: the `teamwork-graph-cli` cask, frozen. It installs to `/usr/local/bin`. Rejected for
three reasons:
- Atlassian sets a minimum version for security fixes, which a pin would hold back.
- The upkeep job also refreshes the OAuth login.
- Group 1.5 already installs CLIs with their own installers and update commands.

**D5. Where reference versions come from.**
- The ten work rows take the work Mac's versions after `brew update` and `brew upgrade` of those
  entries (user decision: start from current releases, not from the stale installs).
- `act` is one of them. It was planned for every host, with its row from the Intel, but installing
  it there also rebuilt Go (1.27.1 to 1.27.4) from source. The user made it work-only (Inbox,
  2026-12-04); the Intel keeps the newer Go, and agentic-task-xoqw decides where act belongs.
- Shared rows are unchanged.

**D6. openusage goes on every host, unfrozen like every app cask.** Its Intel support rests only on
a stale updater manifest, so the apply installs and launches it on the Intel first. If it does not
run there, it becomes work-only before the PR, and the gui-app-install delta changes with it.

**D7. azure-cli and zulu@17 are CLI casks.** Both put a command or a runtime on `PATH`, so they
are frozen like `1password-cli`. zulu@17 installs from a pkg, so a fresh install asks for sudo
inside the interactive run.

**D8. The non-macOS branch** lists neither the work-only entries nor `twg`: machine types are
Macs.

## Risks / Trade-offs

- [A guard breaks bash syntax in one render] → `bash -n` on the personal and work renders, plus
  the render-based array tests.
- [The upgrade changes a CLI the agents use: bkt goes from 0.32 to 0.41] → read bkt's changelog for
  removed flags before upgrading; the agents adapt to anything else.
- [watchman's upgrade pulls many dependencies on the work Mac] → they come as bottles, and R6
  keeps one apply at a time.
- [openusage does not run on x86_64] → the D6 fallback.
- [Ten more packages enter every brew cycle's review] → accepted; agentic-task-2i0c revisits the
  lists.
- [`openspec validate --strict` warns about three long MODIFIED requirements] → they are kept whole,
  as OpenSpec asks; splitting them needs its own change.

## Migration Plan

1. Implement the script and tests. No host changes.
2. Apply slot (R6): wait for any running group apply and set the Beads dependency.
3. Work Mac, through Rex (R5) and `zsh -ic` (R10): `brew update`, then `brew upgrade` of the ten
   work entries; record their versions and write the rows.
4. Intel: `brew install --cask openusage` and launch it.
5. Open the PR. After the merge, run `chezmoi update` on both hosts: the work Mac pins the ten
   work entries, with no drift warning and no orphan-row error. Then archive.

Rollback: revert the PR. Removing a declaration releases its pin through the freeze record.
