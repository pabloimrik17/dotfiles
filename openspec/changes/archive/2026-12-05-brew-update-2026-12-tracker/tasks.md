# Tasks

Run every brew command through `zsh -ic '…'` (rule R10). On the work Mac, work in a tab you open
and close in its Dotfiles Rex session (rule R5). Run bd sync commands from the agentic-task
directory. Set `DOTFILES_BREW_SYNC=no` on every `chezmoi update`.

## 1. Before anything changes

- [x] 1.1 On both hosts run `brew update && brew outdated`; confirm brew offers beads 1.3.4 and dolt
      2.8.0. If either moved, review the new releases as in design.md, send anything breaking or
      worth adopting to the inbox thread "Brew 2026-12 · Tracker" and wait for the answer.
- [x] 1.2 Confirm the work Mac is reachable through Rex and no other agent session is using bd on
      either host; if the work Mac is unreachable, stop and ask in the thread (rule R4).
- [x] 1.3 On the Intel Mac free disk until `df -g /System/Volumes/Data` shows at least 13 GiB.

## 2. PR 1: lift the hold

- [x] 2.1 Remove the beads entry from `.chezmoitemplates/brew-holds`; verify the rendered install
      script and `brew-sync-frozen` both carry an empty `BREW_HOLDS`.
- [x] 2.2 Update `tests/brew-holds.test.ts` and `tests/install-script.test.ts`, which require at
      least one `BREW_HOLDS` entry, so an empty list passes and a malformed entry still fails;
      `bun test` passes.
- [x] 2.3 Update `docs/manual.html` and `README.md` where they name beads as held (update-manual
      and update-readme skills); verify no text still says beads is held.
- [x] 2.4 Create the stack with `gh stack`, with this branch as its first layer, open PR 1 and
      merge it after CI passes.
- [x] 2.5 Run `chezmoi update` on both hosts; verify `~/.local/state/dotfiles/brew-holds` no longer
      lists beads, `~/.local/state/dotfiles/brew-freezes` lists it, and `brew list --pinned` still
      shows beads at 1.3.0.

## 3. Freeze the store

- [x] 3.1 On both hosts, with the old versions: `bd dolt pull`, `bd conflicts list` (none),
      `bd dolt push`; pull again on the first host, then verify both report the same `dolt_log`
      head.
- [x] 3.2 On both hosts run `bd backup init <directory outside the repo>` and `bd backup sync`;
      verify `bd backup status` reports the backup.
- [x] 3.3 On both hosts run `bd dolt stop`; verify no `dolt sql-server` process remains. Run no bd
      command on a host from here until its upgrade is done.

## 4. Rehearsal on a copy

bd 1.3.4 was released when dolt 2.7.0 was current, so upstream did not test it against 2.8.0. This
group tests the pair with upstream's prebuilt binaries before brew changes anything.

- [x] 4.1 On the Intel Mac download `beads_1.3.4_darwin_amd64.tar.gz` (gastownhall/beads v1.3.4)
      and `dolt-darwin-amd64.tar.gz` (dolthub/dolt, the version reviewed in 1.1) into a scratch
      directory outside every repo; check the beads archive against the release `checksums.txt`.
      Install nothing: verify `which bd dolt` still resolves to the brew binaries.
- [x] 4.2 In a shell whose `PATH` starts with the scratch binaries, create a scratch workspace
      outside every repo (`bd init`, server mode, no remote) and restore the backup of 3.2 into it
      (`bd backup restore <backup directory>`; read `--help` first). Verify `bd version` reports
      1.3.4, the running `dolt sql-server` is the scratch binary, and the issue count matches the
      real store.
- [x] 4.3 In the scratch workspace run `bd list --limit 3`, `bd doctor` without `--fix`,
      `bd sql "select max(version) from schema_migrations"` (66) and `bd recompute-blocked --json`;
      each exits 0. Never add a remote or push from the copy.
- [x] 4.4 Stop the scratch server and delete the scratch workspace and binaries; verify no
      `dolt sql-server` process remains and the real `.beads` directory is unchanged.
- [x] 4.5 If any step of this group fails, stop before group 5: brew and the real store are
      untouched. Report the failure in the thread and wait.

## 5. Intel Mac

- [x] 5.1 `brew install icu4c@79`, then mark it as a dependency (`brew tab --no-installed-on-request
      icu4c@79`; check the flag with `brew tab --help`); verify `brew list --versions icu4c@79`.
- [x] 5.2 With 13 GiB free and no `dolt sql-server` running, `brew upgrade dolt`; verify
      `dolt version` reports 2.8.0 or the version reviewed in 1.1.
- [x] 5.3 With 13 GiB free, `brew-upgrade-pinned beads`; verify `bd version` reports 1.3.4,
      `which -a bd` shows one binary and `brew list --pinned` lists beads.
- [x] 5.4 Verify the tracker: `bd list --limit 3`, `bd doctor` without `--fix` (no errors),
      `bd dolt status` (running on the new binary), `bd dolt pull` and `bd conflicts list` (none),
      `bd sql "select max(version) from schema_migrations"` (66).
- [x] 5.5 If any step of this group fails, stop: do not touch the work Mac, do not push, and report
      in the thread.

## 6. Work Mac

- [x] 6.1 `brew upgrade dolt`, then `brew-upgrade-pinned beads`; verify `dolt version`, `bd version`
      and `brew list --versions icu4c@79` match the Intel Mac.
- [x] 6.2 Repeat the checks of 5.4 on the work Mac.

## 7. Repair and sync

- [x] 7.1 On the Intel Mac run `bd recompute-blocked --json` and record `rows_corrected`; then
      `bd dolt push`.
- [x] 7.2 On the work Mac run `bd dolt pull`, `bd conflicts list` (none),
      `bd recompute-blocked --json` and `bd dolt push`; on the Intel Mac `bd dolt pull`.
- [x] 7.3 Verify both hosts return the same count for
      `bd sql "select count(*) from issues where is_blocked=1"` and that `bd ready` lists work.
- [x] 7.4 Verify `claude plugin list --json` shows the beads plugin at the same version as
      `bd version` on both hosts.

## 8. PR 2: declare dolt and record the versions

- [x] 8.1 Add `dolt` to `BREW_PACKAGES`; set the `beads` and `dolt` rows in
      `.chezmoitemplates/brew-versions` to the versions installed on the Intel Mac, in alphabetical
      position; verify with `bun test` (freeze tests: every package has one row).
- [x] 8.2 Export `DOLT_DISABLE_VERSION_CHECKS=true` in `dot_zshrc.tmpl`; verify `dolt version` in a
      new interactive shell prints no out-of-date warning.
- [x] 8.3 Update `docs/manual.html` and `README.md` for the declared dolt and the variable
      (update-manual and update-readme skills); verify the package lists match `BREW_PACKAGES`.
- [x] 8.4 Add the second layer with `gh stack`, open PR 2 and merge it after CI passes.
- [x] 8.5 Run `chezmoi update` on both hosts; verify `brew list --pinned` lists dolt, the freeze
      record lists it, and the install script prints no drift warning for beads or dolt.

## 9. Records

- [x] 9.1 Rewrite the Beads memory `this-host-second-computer-runs-bd-pinned-to` with the new
      versions and the end of the hold; verify with `bd memories pinned`.
- [x] 9.2 Run `openspec validate brew-update-2026-12-tracker --strict`; it passes.

## Workflow follow-up

- Archive the change after PR 2 merges and both hosts show no drift.
- Close agentic-task-3x6d.5 and publish the Beads data.
