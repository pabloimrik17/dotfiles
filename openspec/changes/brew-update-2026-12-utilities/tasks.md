# Tasks

Run every brew command through `zsh -ic '…'` (rule R10), with `HOMEBREW_NO_AUTO_UPDATE=1` except in
1.1. On the work Mac, work in a tab you open and close in its Dotfiles Rex session (rule R5); read
output with `rex capture`. Set `DOTFILES_BREW_SYNC=no` on every `chezmoi update`; on the work Mac pull
the source and apply only this group's paths with `chezmoi apply --no-tty <paths>` (Beads memory
work-mac-chezmoi-local-drift). No other apply of the cycle runs at the same time (rule R6). If the
work Mac is unreachable, stop and ask (rule R4). "13 GiB free" means `df -g /System/Volumes/Data`
shows at least 13 available. Every dry run is its own step: read "Would upgrade N dependents" and
stop if it lists anything not named in the step. Never run `mole clean`, `mole purge`,
`mole analyze`, `brew test mole` or a bare `llmfit` (decision 11). Steps marked "Owner:" need the
owner; ask in the inbox thread "Brew 2026-12 · Utilities" and wait.

## 1. Before anything changes

- [x] 1.1 On both hosts run `brew update && brew outdated`; confirm brew offers mole 1.76.0, llmfit
      1.1.22 and ticker 5.3.0. If any moved, review the new releases as in design.md, including what
      else could interest us, send anything breaking or worth adopting to the thread and wait.
- [x] 1.2 Confirm the work Mac is reachable through Rex (rule R4).
- [x] 1.3 Baseline on each host, saved in the scratchpad: `brew list --versions mole llmfit ticker go`,
      `brew list --pinned`, `which -a mole mo llmfit ticker`, `test -e ~/.config/mole` (absent on
      both) and `df -g /System/Volumes/Data`.

## 2. Intel Mac

- [x] 2.1 `brew unpin mole && brew upgrade --dry-run mole`. It lists only mole, or go and mole
      (decision 9); otherwise `brew pin mole`, stop and ask.
- [x] 2.2 Only if 2.1 listed go: `brew upgrade --dry-run go` lists only go. With 13 GiB free,
      `brew upgrade go`; verify `go version` prints go1.27.5.
- [x] 2.3 With 13 GiB free, `brew-upgrade-pinned mole`. Verify `mole --version` and `mo --version`
      print 1.76.0, `mole --help` lists clean, purge, analyze, status and history,
      `brew list --pinned` lists mole, and `$(brew --prefix)/share/zsh/site-functions/_mole` exists.
- [x] 2.4 `brew unpin AlexsJones/llmfit/llmfit && brew upgrade --dry-run AlexsJones/llmfit/llmfit`
      lists only llmfit; otherwise pin it again, stop and ask. Then
      `brew-upgrade-pinned AlexsJones/llmfit/llmfit`. Verify `llmfit --version` prints 1.1.22,
      `llmfit --help` lists fit, recommend, info and doctor, and `brew list --pinned` lists llmfit.
- [x] 2.5 ticker: verify `brew outdated achannarasappa/tap/ticker` prints nothing and `ticker --version`
      prints 5.3.0 (decision 2).
- [x] 2.6 Verify `~/.config/mole` is still absent.
- [x] 2.7 If any step of group 2 fails, stop: `brew pin` any formula it left unpinned (mole after a
      failed go build), do not touch the work Mac, and report in the thread (rule R4).

## 3. Work Mac (bottles and tarballs)

- [x] 3.1 `brew unpin mole && brew upgrade --dry-run mole` lists only mole; otherwise pin it again,
      stop and ask. Then `brew-upgrade-pinned mole`. Verify as in 2.3.
- [x] 3.2 llmfit as in 2.4 (from 1.1.20).
- [x] 3.3 ticker as in 2.5, and `~/.config/mole` as in 2.6.
- [x] 3.4 Verify `brew list --versions mole llmfit ticker` matches the Intel Mac.

## 4. The PR, from this branch

- [x] 4.1 `.chezmoitemplates/brew-versions`: the `mole` and `AlexsJones/llmfit/llmfit` rows take the
      versions installed on the Intel Mac. Verify `bun test` passes.
- [x] 4.2 `docs/manual.html`, mole Trash warning and the `mole clean --whitelist` row, with the
      update-manual skill: drop the `MOLE_SKIP_TRASH_CLEANUP` sentence; the opt-out is ticking the
      Trash row in `mole clean --whitelist`, never a hand-written `~/.config/mole/whitelist`, which
      replaces mole's default protections (decisions 3 and 4).
- [x] 4.3 Manual, mole: a real `mole clean` prunes Docker build cache older than 7 days and dangling
      images while Docker runs; the opt-out is its whitelist row (decision 5). Ignore the update
      notice and never run `mo update`; versions move through `BREW_VERSIONS` (decision 6).
- [x] 4.4 Manual, mole: the first `mole purge`, dry run included, saves the discovered roots to
      `~/.config/mole/purge_paths`; `mole purge --paths` edits them. In analyze, Delete/⌫ opens the
      confirmation and Enter confirms; `--help` lists `--json` (decision 7). A `mole history` row
      (decision 8).
- [x] 4.5 Manual, ticker: the TUI footer shows "↑ v5.3.0 available" in place of the refresh timer
      until achannarasappa/ticker#382 ships; ignore it (decision 6). Manual, llmfit: the TUI also
      starts a local dashboard on 127.0.0.1:8787; `--no-dashboard` skips it (decision 10).
- [x] 4.6 Verify `rg -n 'MOLE_SKIP_TRASH_CLEANUP|<code>-json</code>' docs/manual.html` finds nothing
      and each of `mole history`, `purge_paths`, `mo update`, `no-dashboard`, `builder prune` and
      `v5.3.0 available` is found in `docs/manual.html`. Check `README.md` with the update-readme
      skill.
- [ ] 4.7 `bun test` and `openspec validate brew-update-2026-12-utilities --strict` pass. Open the PR.
      Owner: agree to the merge in the thread; merge it once CI passes.

## 5. After the PR merges

- [ ] 5.1 Intel: `DOTFILES_BREW_SYNC=no chezmoi update`; work Mac: the source pull plus a path-limited
      `chezmoi apply --no-tty` of the install script (or the install script outside chezmoi, as in
      groups 9 and 10). Verify `brew list --pinned --versions` shows mole 1.76.0 and llmfit 1.1.22 on
      both hosts and no drift warning names mole, llmfit or ticker.

## Workflow follow-up

- Archive the change in its own PR, as the earlier groups did, and close agentic-task-3x6d.25.
