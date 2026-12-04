# Tasks

## 1. Shared reference data (D1)

- [x] 1.1 Move the body of `BREW_VERSIONS` (rows, guards, comment) to `.chezmoitemplates/brew-versions` and
  the body of `BREW_HOLDS` to `.chezmoitemplates/brew-holds`. The install script includes both. Check that
  the personal, work and no-machine-type renders match the renders from before the move, byte for byte
- [x] 1.2 Send every install-script render in `tests/brew-freeze.test.ts` and `tests/install-script.test.ts`
  through a render that passes `--source <repo>`. Change the raw `BREW_HOLDS` read in
  `tests/brew-holds.test.ts` to a render. `bun test` passes
- [x] 1.3 Check that oxfmt leaves both partials untouched (`bun run lint:oxfmt`, then stage a partial and run
  lint-staged), and add them to `.oxfmtignore` if it does not

## 2. brew-sync-frozen (D2–D5, D7)

- [x] 2.1 Write `dot_local/bin/executable_brew-sync-frozen.tmpl`: the `XDG_CONFIG_HOME` default, both arrays
  from the partials, and the logic block between markers. The logic covers held and source skips, the
  behind test, `--list` with exit status 0, 3 or 1, the per-package unpin, upgrade and pin with the INT and
  TERM trap, the amd64 floor and the results report. `bash -n` passes on the personal and work renders
- [x] 2.2 Add the darwin guard for `.local/bin/brew-sync-frozen` to `.chezmoiignore`. Check with
  `chezmoi managed --source .` overriding `.chezmoi.os` to `linux` and to `darwin`
- [x] 2.3 In `tests/brew-sync-frozen.test.ts`, with stubs for `brew`, `df` and `uname`, cover one test per
  scenario of these requirements: "A sync upgrades every behind frozen package one at a time" (the
  interrupt test runs under `script -q /dev/null`, as in `tests/brew-upgrade-pinned.test.ts`), "A sync
  reports each result and any overshoot", "A sync never advances a held package or a package from another
  source", "A sync can be previewed without changing anything", "A sync sees the third-party taps in any
  shell" (run on the full render) and "On amd64 a sync stops below a 13 GiB disk floor". `bun test` passes
- [x] 2.4 Add the render test for "A sync uses the reference versions and holds of the same render": for
  personal and work, the helper's rows and hold names equal the install script's. `bun test` passes
- [x] 2.5 Live check on the Intel that the `XDG_CONFIG_HOME` default changes the outcome. Extract the logic
  block with a fixture row `schpet/tap/linear|2.7.0` (installed 2.6.0; brew offered 4.0.0 at the epic
  snapshot), and run `--list` under `env -u XDG_CONFIG_HOME`, once with the default line and once
  without it. With the default, expect one line for linear with a real brew version: the source check
  passes and `brew outdated` lists it. Without it, expect a skip as another source or `brew: ?`. If
  both runs print the same thing, the check proves nothing: find out why before moving on

## 3. Install-script offer (D6)

- [x] 3.1 Add `offer_brew_sync` between `# BEGIN BREW_SYNC_OFFER` and `# END BREW_SYNC_OFFER`, called right
  after `apply_brew_freeze`, and the optional `no` argument of `confirm()` (D8). `bash -n` passes on both renders, and the existing order test still sees the
  freeze pass between Group 3 and Group 4
- [x] 3.2 Tests in `tests/brew-sync-frozen.test.ts` with stubs for `confirm`, the TTY probe and the helper:
  one per scenario of "The install script offers the sync once after the freeze pass", "Only a person at a
  terminal can accept the sync" and "A failed sync is a warning in the install script", plus the missing
  helper warning, and an amd64 host with nothing behind (no note, no prompt). A test drives `confirm`'s
  `no` mode: an empty reply declines and `y` accepts, and existing callers keep `[Y/n]`. `bun test` passes
- [x] 3.3 Run the update-manual skill for `docs/manual.html` (the helper, `--list`, the offer and
  `DOTFILES_BREW_SYNC`) and the update-readme skill for `README.md`. Check that both name the command and
  the variable as implemented

## 4. Spec and tracker notes

- [x] 4.1 Add the sync to the Purpose of `openspec/specs/brew-version-pins/spec.md`, which an archive leaves
  alone. Check that `openspec validate brew-version-pins --type spec` passes
- [x] 4.2 Add a note to agentic-task-zsdv: `brew-upgrade-pinned` checks only the hold record, so a declared
  hold pinned by hand is not refused. Check with `bd show agentic-task-zsdv`

## 5. Validate

- [x] 5.1 `openspec validate add-brew-sync-frozen` passes. `--strict` reports only the long MODIFIED drift
  requirement, which was already over 500 characters in the main spec
- [x] 5.2 `bun test`, `bun run lint:oxfmt` and `bun run lint:fallow` pass

## Workflow follow-up

- Open the PR and merge it.
- After the merge, run `chezmoi update` on the Intel: no sync prompt.
- On the work Mac, through Rex, in a tab of the Dotfiles session that you open and close yourself: the
  offer lists ticker and llmfit. Accepting would move llmfit to 1.1.20 ahead of group 11, so ask in the
  Inbox before answering. A yes there is the live check of the acceptance criterion.
- Add to epic agentic-task-3x6d (R3.4): `chezmoi update` runs driven through Rex set
  `DOTFILES_BREW_SYNC=no` unless the group's thread asks for a sync.
- Archive the change and close agentic-task-3x6d.3.
