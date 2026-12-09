# Tasks

Run every brew command through `zsh -ic '…'` (rule R10). On the work Mac, work in a tab you open
and close in its Dotfiles Rex session (rule R5). Set `DOTFILES_BREW_SYNC=no` on every
`chezmoi update`. No other apply of the cycle runs at the same time (rule R6).

## 1. Before anything changes

- [x] 1.1 Confirm agentic-task-u1j6 is closed: the fix is merged in DATF and its release-please PR
      is open, not merged.
- [x] 1.2 On both hosts run `brew update && brew outdated`; confirm brew offers linear 4.0.0. If it
      moved, review the new releases as in design.md, check them against the DATF fix, send
      anything breaking or worth adopting to the inbox thread "Brew 2026-12 · linear" and wait.
- [x] 1.3 Confirm the work Mac is reachable through Rex; if not, stop and ask in the thread
      (rule R4).
- [x] 1.4 Read `plugins/autonomous/update-holds.json` for the range from 2.8.0 to the fixed
      release; anything the work Mac must accept goes to the thread before the update.

## 2. Stop the loop

- [x] 2.1 On both hosts stop the autonomous loop (`/autonomous:loop-stop`) and verify no loop
      process remains. Start none with `--apply` until group 5; the dry iterations of 3.3 and
      4.3 run once that host has linear and the plugin updated.
- [x] 2.2 Merge the DATF release-please PR; verify the release is published and note the version.

## 3. Intel Mac

- [x] 3.1 `brew-upgrade-pinned schpet/tap/linear`; verify `linear --version` prints the version
      reviewed in 1.2, `linear auth whoami` shows MonoLab and `brew list --pinned` lists linear.
- [x] 3.2 Update the autonomous plugin to the release of 2.2; verify with `claude plugin list`.
- [x] 3.3 Run a dry iteration (`/autonomous:loop` without `--apply`); it reads the Linear tasks
      without error.
- [x] 3.4 Hand checks on a disposable issue and label: `label create -n <name> -c '#rrggbb'`,
      `issue update <id> --add-label` (existing labels kept), `--remove-label`, `--state`,
      `--description-file`, `issue comment add --body-file`, `issue comment list --json` (array).
      Delete both with `linear issue delete <id> --yes` and `linear label delete <name> --yes`.
- [x] 3.5 If any step of this group fails, stop: do not touch the work Mac, leave the loop stopped
      and report in the thread.

## 4. Work Mac

- [x] 4.1 `brew-upgrade-pinned schpet/tap/linear`; verify as in 3.1 and that the version matches
      the Intel Mac.
- [x] 4.2 Update the autonomous plugin to the same release; verify with `claude plugin list`.
- [x] 4.3 Run a dry iteration; it reads the Linear tasks without error.

## 5. Restart

- [ ] 5.1 Restart the loop on the hosts where it ran before 2.1.

## 6. dotfiles PR

- [x] 6.1 Set the `schpet/tap/linear` row in `.chezmoitemplates/brew-versions` to the version
      installed on the Intel Mac; `bun test` passes.
- [x] 6.2 In `run_onchange_install-packages.sh.tmpl`, replace the checklist above `BREW_PACKAGES`
      with the dry-iteration rule (experiments:writing-comments skill); verify no `linear` command
      list remains there and the auth guidance names no 2.6.0.
- [x] 6.3 Update `docs/manual.html` (the row value and "triage checklist" wording) with the
      update-manual skill; check `README.md` with update-readme.
- [x] 6.4 Open the PR on this branch and merge it after CI passes.
- [x] 6.5 Run `chezmoi update` on both hosts; verify the install script prints no drift warning
      for linear.

## 7. Records

- [x] 7.1 Run `openspec validate brew-update-2026-12-linear --strict`; it passes.

## Workflow follow-up

- Archive the change after the PR merges and both hosts show no drift.
- Close agentic-task-3x6d.7 and publish the Beads data.
