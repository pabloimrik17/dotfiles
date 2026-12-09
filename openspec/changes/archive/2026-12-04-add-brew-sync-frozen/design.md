# Design

## Context

See proposal.md for why, and the `brew-version-pins` delta for the required behavior. What shapes the
approach:

- `BREW_VERSIONS` and `BREW_HOLDS` are inline arrays in `run_onchange_install-packages.sh.tmpl`.
  Work-only rows sit inside machine-type guards, so a regex over the raw template stops at a guard's
  `)` (reconcile-mac-packages, D2). Reference data must come from a render.
- The script is `run_onchange_`: chezmoi runs it only when its rendered content changes, which
  includes every row bump.
- chezmoi updates entries in ASCII order of target name (application-order docs, checked
  2026-12-04). `.local/bin/brew-sync-frozen` is therefore written before `install-packages.sh` runs
  in a full apply.
- A partial in `.chezmoitemplates` renders through `chezmoi execute-template` only with
  `--source <repo>`. Without it the lookup goes to `~/.local/share/chezmoi`. Checked 2026-12-04:
  today that fails with "template not defined"; once the partial is merged it would render stale
  rows.
- `confirm()` reads `/dev/tty` and answers no without one. The script's stdout already goes to
  `/dev/tty`.
- `brew-upgrade-pinned` is a zsh function, so it is unreachable from bash, and it checks only the hold
  record.
- Only `.zshrc` exports `XDG_CONFIG_HOME`. Brew reads tap trust from `$XDG_CONFIG_HOME/homebrew` and
  otherwise from `~/.homebrew`, which holds no trust store (agentic-task-zsdv).
- macOS `sort` (2.3-Apple) has `-V`. Checked 2026-12-04, it orders `1.17.0 < 1.17.0_1`,
  `3.7a < 3.7b < 3.10`, `17.0.9.1,17.60.1 < 17.0.21.1,17.70.201` and `2026.9.1.00 < 2026.11.30.00`.
- aoe depends on tmux (`brew info aoe`; `brew deps --installed` misses it). Brew refuses to upgrade a
  formula while a pinned dependency is not at the latest version brew offers (`formula_installer.rb`,
  checked 2026-12-04).

## Goals / Non-Goals

**Goals:**

- A single source for reference versions and holds, shared by the install script and the helper.
- All "behind", arch and floor logic in the helper; the install script only asks and calls.

**Non-Goals:**

- Turning `brew-upgrade-pinned` into an executable, or making it check declared holds:
  agentic-task-zsdv.
- An offer on every apply (a separate `run_after_` script). A declined offer comes back with the next
  content change, and `brew-sync-frozen` runs by hand at any time.
- Package arguments, a forced `brew update` before upgrading, and switching a package's source
  automatically.
- Hosts other than macOS.

## Decisions

**D1. The reference data lives in two partials.** `.chezmoitemplates/brew-versions` holds the body
of `BREW_VERSIONS`: its rows, its guards and its comment. `.chezmoitemplates/brew-holds` holds the
body of `BREW_HOLDS`. The install script and the helper each render
`NAME=(
{{ template "…" . }}
)`, so a row bump changes both renders.
Alternatives:
- A rendered data file that the helper reads. That is one more managed path, and it holds the same
  partial.
- Rows passed as arguments by the install script. Rejected: a manual run would have no data.

**D2. The helper is one bash template.** `dot_local/bin/executable_brew-sync-frozen.tmpl`:
`#!/bin/bash`, an `XDG_CONFIG_HOME` default, `HOMEBREW_NO_AUTO_UPDATE=1`, the two arrays, then its
logic between `# BEGIN BREW_SYNC_FROZEN_HELPERS` and `# END BREW_SYNC_FROZEN_HELPERS`. Tests extract
that block and supply their own arrays, as `tests/brew-freeze.test.ts` does. The data invariant and
both environment lines are tested on the full render. `.chezmoiignore` drops the helper when
`.chezmoi.os` is not `darwin`.

**D3. Deciding that a package is behind.**
- Frozen set: every name in `BREW_VERSIONS`, minus held names. Held names are the declared
  `BREW_HOLDS` names plus the lines of `${XDG_STATE_HOME:-~/.local/state}/dotfiles/brew-holds`.
- Kind: one `brew list --formula --versions` and one `brew list --cask --versions`, looked up by short
  name (`${pkg##*/}`). A name in neither list is not installed and is skipped silently.
- Installed version: the pinned version from `brew list --pinned --versions` when the package is
  pinned, the same value the drift check compares, so `--list` and the drift warnings never
  disagree. An unpinned package uses the highest version its list shows.
- Source: a tap-qualified formula whose qualified name fails `brew list --formula`, while its short
  name succeeds, is from another source, the same test the freeze uses.
- Behind: installed differs from the reference and `sort -V` puts it first.
  Alternative: `brew ruby` with Homebrew's `Version` class. Rejected: a Ruby launch per run, and
  harder to stub in tests.

**D4. `--list` carries the floor and arch state.**
- Output: one line per behind package, `name installed → ref reference (brew: current)`. The current
  version comes from `brew outdated --verbose` (`--formula`, and `--cask --greedy`), and is `?` when
  brew does not list the package.
- stdout holds only package lines, so a caller can count them. On amd64, when at least one package is
  behind, `--list` also prints one note on stderr saying every upgrade there is a source build. With
  nothing behind it prints nothing at all.
- Exit status: 0 when listing worked (empty or not), 3 when an amd64 host with a behind package is
  below the floor (the list is still printed), 1 when a brew call failed. The install script never
  repeats the floor constant or the arch test.

**D5. One package at a time.** For each behind package in row order, except that a behind formula
goes before every behind formula that depends on it (user decision, 2026-12-04): one
`brew deps --formula --include-build --for-each` over the formula candidates, then a stable sort by
the number of candidate dependencies. `brew deps` is recursive, so that count orders a dependency
first. If `brew deps` fails, it warns and keeps row order (user decision, 2026-12-04): aborting
would let one unreadable formula block every sync.
1. On amd64, check the floor: `df -k` on `brew --prefix`, at least 13 × 1024² KiB available.
   Below it, warn and stop with status 3.
2. Set a trap on INT and TERM that pins again and exits 130. It goes up before the unpin, so an
   interrupt that lands while `brew unpin` runs still leaves the package pinned.
3. `brew unpin --<kind> <short>`. If it fails, clear the trap, record a failure and go to the next
   package.
4. `brew upgrade --<kind> <package>`, with the declared name: a bare tap formula name can resolve to
   homebrew/core, as `llmfit` does. Brew does not auto-update first (`HOMEBREW_NO_AUTO_UPDATE=1`,
   user decision 2026-12-04): a refresh of the taps, which brew runs when its last update is over
   24 h old, could install past the version the brew column of `--list` showed at consent.
5. `brew pin --<kind> <short>`, whatever the upgrade returned. Then clear the trap.
6. Re-read the installed version, print `old → new`, and warn on overshoot or when the package is
   still behind.

The final status is 0, or 1 when any step failed. Arch comes from `uname -m` (`x86_64` means amd64),
the same value chezmoi reports as `.chezmoi.arch`.
Alternative: one `brew upgrade a b c`. Rejected: the epic forbids bulk upgrades (R3.3), and a single
failure would hide which package broke.

**D6. The install-script offer.** `offer_brew_sync` sits between `# BEGIN BREW_SYNC_OFFER` and
`# END BREW_SYNC_OFFER`, called right after `apply_brew_freeze`, so tests can stub `confirm`, the TTY
probe and the helper.
1. Helper path: `$HOME/.local/bin/brew-sync-frozen`. If it is not executable, warn and return. A
   partial apply can reach the script before the helper exists.
2. `DOTFILES_BREW_SYNC=no`: return without running brew. Another value besides `yes` and `no`: warn,
   then treat it as unset.
3. Run `--list` and capture its stdout. Its stderr, the amd64 note, reaches the terminal at once,
   ahead of the lines the script prints next. Status 1: warn and return. No lines: return silently,
   so a host with nothing behind sees no note and no prompt. Otherwise print the lines, and take N
   from their count. Status 3: warn that the sync needs 13 GiB free, and return.
4. `yes`: probe the TTY with `{ : </dev/tty; } 2>/dev/null`. Without one, warn and return; with one,
   continue. Unset: `confirm "Sync N behind frozen packages?" no`, and return on no (D8).
5. Run the helper. On a non-zero status, warn and name `brew-sync-frozen --list`. Never call
   `error` (requirement "A failed sync is a warning in the install script").

**D7. Output prefix.** The helper prints `[brew-sync-frozen]`. Inside the install run it is still told
apart from `[dotfiles]`.

**D8. The sync prompt defaults to no (user decision, 2026-12-04).** `confirm()` takes an optional
second argument, `no`. With it, the prompt reads `[y/N]` and only a reply that starts with `y` or `Y`
accepts; an empty reply declines. A missing TTY still declines, and existing callers are unchanged.
Every other prompt in the script installs something missing, so an accidental Enter costs little.
This one upgrades tools already installed, accepts the whole batch at once, can jump ahead of the
version a group has reviewed (llmfit 1.1.20 on the work Mac today), and on amd64 starts source
builds.
Alternative: plain `confirm()`, where Enter accepts. Rejected for the reasons above.
Alternative: a separate `confirm_no()`. Rejected: two prompt readers would drift apart.

## Risks / Trade-offs

- [A test renders the install script without `--source` and reads stale rows once the partial is
  merged] → Every install-script render in the tests goes through one helper that passes `--source`.
- [`brew outdated --verbose` changes its text] → The brew column shows `?`; the sync itself does not
  read it.
- [A frozen formula depends on another frozen formula, as aoe needs tmux] → A behind dependency is
  upgraded first. Brew still refuses when the dependency matches its row but brew offers a newer
  version (tmux 3.7b against 3.8 on the Intel today): the upgrade fails, the formula is pinned again
  and the failure is reported. A cycle that bumps aoe also bumps tmux to its newest version.
- [An accepted sync on amd64 compiles build dependencies that stay installed] → The source-build
  warning before the prompt, and the floor before each package.
- [A sync moves a host past a version the cycle has reviewed, for example llmfit 1.1.20 before
  group 11] → `--list` shows the brew column before consent, and the epic note sets
  `DOTFILES_BREW_SYNC=no` for runs driven through Rex.
- [Brew's tap metadata is stale, so its current version is below the reference] → Without the
  auto-update the upgrade lands short, and the package is reported as still behind. Run
  `brew update` by hand, then sync again.
- [Silent success, against `managed-step-failure-visibility`] → The `XDG_CONFIG_HOME` default and its
  test. A failed sync is a warning, and `--list` and the drift warnings stay as the check.
- [oxfmt runs on every staged file] → Check that it leaves the extensionless partials and the
  `.tmpl` helper untouched; otherwise add them to `.oxfmtignore`.

## Migration Plan

Merging changes the install script's render, so the next `chezmoi update` installs the helper and
runs the script. A host with nothing behind sees no prompt. On the work Mac today the offer lists
ticker (5.2.1, reference 5.3.0, brew 5.3.0) and llmfit (1.1.15, reference 1.1.16, brew 1.1.20).
Rollback: revert the commit. The helper leaves every package pinned, so nothing needs undoing on the
hosts.
