# Tasks

Run every brew command through `zsh -ic '…'` (rule R10), with `HOMEBREW_NO_AUTO_UPDATE=1` except in
1.1. On the work Mac, work in a tab you open and close in its Dotfiles Rex session (rule R5). Set
`DOTFILES_BREW_SYNC=no` on every `chezmoi update`; on the work Mac apply only this group's files
with `chezmoi apply --no-tty <paths>` (Beads memory work-mac-chezmoi-local-drift). No other apply
of the cycle runs at the same time (rule R6). "13 GiB free" means `df -g /System/Volumes/Data`
shows at least 13 available. Never run `atuin setup`, and decline any offer to turn atuin threads
on (design decision 5). Steps marked "Owner:" need the owner; ask in the inbox thread
"Brew 2026-12 · Shell" and wait.

## 1. Before anything changes

- [x] 1.1 On both hosts run `brew update && brew outdated`; confirm brew offers starship 1.28.0,
      zoxide 0.11.0, fzf 0.75.0 and atuin 18.26.0. If any moved, review the new releases as in
      design.md, including what else could interest us, send anything breaking or worth adopting
      to the thread and wait.
- [x] 1.2 Confirm the work Mac is reachable through Rex; if not, stop and ask in the thread (rule R4).
- [x] 1.3 On both hosts back up zoxide's database:
      `cp ~/Library/Application\ Support/zoxide/db.zo ~/zoxide-pre-0.11-$(date +%F).zo`, and record
      `zoxide query -l --all | wc -l` (197 on the Intel Mac and 570 on the work Mac on 2026-12-07).

## 2. Intel Mac

For each package: `brew unpin <pkg> && brew upgrade --dry-run <pkg>`. The dry-run may list only
that package; if it lists rust, cmake, protobuf, pkgconf, go or anything else, `brew pin <pkg>`,
stop and ask (design decision 9). Then, with 13 GiB free, `brew-upgrade-pinned <pkg>` and verify
`brew list --pinned` lists it.

- [x] 2.1 starship. Verify `starship --version` prints 1.28.0. In a new shell, in a branch with an
      upstream, the prompt shows the same directory, branch and status as before, including
      `⇡`/`⇣` counts after a local commit; `starship print-config` reports no unknown key.
- [x] 2.2 zoxide, with the first query in the same command:
      `brew-upgrade-pinned zoxide && zoxide query -l --all | wc -l`. Verify the count equals 1.3's,
      `~/.local/share/zoxide/db.txt` has that many lines and `db.zo` is gone; then
      `rmdir ~/Library/Application\ Support/zoxide`. On a mismatch: delete `db.txt`, copy the
      backup to `~/Library/Application Support/zoxide/db.zo`, run the query again and compare.
      Verify `zoxide init zsh --cmd cd | grep -A3 __zoxide_doctor` still shows the `$- == *i*`
      guard, and that `cd` in a Claude Code Bash call prints nothing on stderr.
- [x] 2.3 fzf. Verify `fzf --version` prints 0.75.0. In a new shell: Alt+C opens fzf with the
      `eza` preview; Ctrl+T on an empty prompt opens the fzf file picker with the `glow`/`bat`
      preview; Ctrl+T after `git checkout ` opens tv; Ctrl+R opens atuin.
- [ ] 2.4 atuin. Verify `atuin --version` prints 18.26.0. Run `atuin status` in a new shell; verify
      `~/Library/LaunchAgents/sh.atuin.daemon.plist` exists and
      `launchctl print gui/$(id -u)/sh.atuin.daemon` succeeds. Owner: accept the Login Item notice;
      open Ctrl+R, dismiss the what's-new popup without running `atuin resume`, and confirm Ctrl+T
      still belongs to tv. Close shells opened before the upgrade (their `?` key is dead).
- [x] 2.5 If any step of group 2 fails, stop: do not touch the work Mac, and report in the thread.

## 3. Work Mac

- [x] 3.1 For each of starship, zoxide, fzf and atuin, in that order: the dry-run as its own step,
      reading "Would upgrade N dependents"; stop if it lists anything outside this group. Then
      `brew-upgrade-pinned <pkg>` (bottles) and verify as in 2.1 to 2.4. zoxide's count is the
      one recorded in 1.3.
- [x] 3.2 Verify `brew list --versions starship zoxide fzf atuin` matches the Intel Mac.

## 4. Dotfiles PR, after both hosts upgrade

Use the experiments:writing-comments skill for every comment touched.

- [x] 4.1 `.chezmoitemplates/brew-versions`: set the starship, zoxide, atuin and fzf rows to the
      versions installed on the Intel Mac; delete the direnv row.
- [x] 4.2 `run_onchange_install-packages.sh.tmpl`: remove `direnv` from `BREW_PACKAGES` and from
      the three "CLI tools" info lines. `tests/install-script.test.ts`: drop `direnv` and keep the
      expected count right.
- [x] 4.3 `dot_zshrc.tmpl`: delete the direnv hook line; drop `right:` from `--preview-window`;
      delete the `FZF_CTRL_T_OPTS` export; reword the init-order comment so atuin takes Ctrl+R
      without "AI-powered", and delete the `?`-widget comment above `atuin init`.
- [x] 4.4 `dot_config/starship.toml`: remove the values and sections listed in design decision 7.
- [x] 4.5 `dot_config/atuin/config.toml`: delete `[ai]`. Delete `dot_config/atuin/TERMINAL.md` and
      `dot_config/atuin/private_permissions.ai.toml`. Add `.config/atuin/TERMINAL.md` and
      `.config/atuin/permissions.ai.toml` to `.chezmoiremove` with a one-line reason.
- [x] 4.6 `dot_config/television/config.toml`: delete the `"zoxide" = ["z"]` trigger.
- [x] 4.7 `docs/manual.html` and `README.md` (update-manual and update-readme skills): the atuin
      section drops the `?` and `TERMINAL.md` rows and describes the daemon as a launchd agent
      that records history; README drops direnv; any mention of the fzf options changed above.
- [x] 4.8 `zsh -n` on the rendered `~/.zshrc` (`chezmoi execute-template < dot_zshrc.tmpl`),
      `bun test`, and `openspec validate brew-update-2026-12-shell --strict` pass.
- [x] 4.9 Open the PR and merge it.

## 5. After the merge, both hosts

- [x] 5.1 `chezmoi update` (Intel) or the pull plus a path-limited `chezmoi apply --no-tty` of this
      group's files and the install script (work Mac). Confirm no drift warning for the group, the
      direnv pin is released, and `~/.config/atuin/TERMINAL.md` and `permissions.ai.toml` are gone.
- [x] 5.2 `brew uninstall direnv`, then `brew autoremove --dry-run`: remove bash only if it is
      listed, and nothing else without asking in the thread.
- [x] 5.3 Delete `~/.fzf.zsh` and `~/.fzf.bash` where present, and
      `~/.local/share/atuin/ai_sessions.db*` (design decision 3).
- [x] 5.4 In a new shell: no `_direnv_hook` function, the prompt as in 2.1, `cd` jumps as before.
- [x] 5.5 Delete the zoxide backups, then archive the change.
