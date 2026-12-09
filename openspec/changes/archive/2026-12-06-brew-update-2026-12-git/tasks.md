# Tasks

Run every brew command through `zsh -ic '…'` (rule R10), with `HOMEBREW_NO_AUTO_UPDATE=1` except in
1.1. On the work Mac, work in a tab you open and close in its Dotfiles Rex session (rule R5). Set
`DOTFILES_BREW_SYNC=no` on every `chezmoi update`. No other apply of the cycle runs at the same time
(rule R6). "13 GiB free" means `df -g /System/Volumes/Data` shows at least 13 available.

## 1. Before anything changes

- [x] 1.1 On both hosts run `brew update && brew outdated`; confirm brew offers git 2.56.1, git-delta
      0.23.0, lazygit 0.67.0, tuicr 0.30.0, libgit2 1.9.7_3, llhttp 9.5.0, pcre2 10.49 and
      libunistring 1.5, and on the Intel Mac openssl@4 4.1.1 and pkgconf 3.0.11. If any moved,
      review the new releases as in design.md, send anything breaking or worth adopting to the inbox
      thread "Brew 2026-12 · Git" and wait.
- [x] 1.2 Confirm the work Mac is reachable through Rex; if not, stop and ask in the thread
      (rule R4). Run `sw_vers -productVersion` there; below 15 these formulae have no bottles, so
      stop and ask.
- [x] 1.3 On the work Mac record `brew list --versions openssl@4 pkgconf libgit2 llhttp pcre2
      libunistring` and `which -a git tuicr` in the thread.

## 2. PR 1: config the current versions already accept

- [x] 2.1 In `dot_zshrc.tmpl`, prepend brew's git keg bin with the OS/arch conditional the fzf
      block uses (`/opt/homebrew/opt/git/bin`, `/usr/local/opt/git/bin`), removing any earlier copy of the entry (spec `zsh-config`). Verify the rendered `~/.zshrc` with
      `chezmoi execute-template` on the Intel Mac and that `bun test` passes; 2.6 checks both hosts.
- [x] 2.2 In `dot_gitconfig.tmpl` add `followRemoteHEAD = always` to `[fetch]`; verify
      `git config --global fetch.followRemoteHEAD` after the apply in 2.6 prints `always`.
- [x] 2.3 In `dot_config/lazygit/config.yml.tmpl`, move `authorColors` under `gui.theme`, add a
      top-level `update:` block with `method: never`, and correct the `shrinkSidePanelsToContent`
      comment from width to height (experiments:writing-comments skill). Verify lazygit 0.65 starts
      with no config error.
- [x] 2.4 In `dot_config/tuicr/config.toml` add `wrap = true` among the top-level keys, above
      `comment_types`; verify `tuicr -w` (0.25) wraps a long line in a scratch repository.
- [x] 2.5 Update `docs/manual.html` (update-manual skill: followRemoteHEAD, lazygit update
      reminders, tuicr wrap) and check `README.md` with update-readme; verify the manual names every
      key PR 1 adds.
- [x] 2.6 Create the stack with `gh stack`, with this branch as its first layer; open PR 1 and
      merge it after CI passes. Run `chezmoi update` on both hosts and verify:
      `zsh -ic 'which -a git'` lists brew's git keg first (the work Mac shows brew's 2.55.0, not
      Apple's 2.54.0); lazygit starts with no update menu; `chezmoi status` is clean afterwards.
      Done 2026-12-05 (dotfiles#294). On the work Mac only `~/.zshrc`, the lazygit config and
      the tuicr config were applied: the owner keeps `~/.gitconfig`, the gh-dash config and
      `review-team.md` locally modified, so `chezmoi status` lists those three there and
      `fetch.followRemoteHEAD` was set with `git config --global`.

## 3. Intel Mac: dependencies

Each step compiles one formula, except 3.7: llhttp cannot be upgraded alone (design decision 9).

- [x] 3.1 Free disk until 13 GiB are free.
- [x] 3.2 Run `brew upgrade --dry-run libgit2`. On 2026-12-05 it listed ca-certificates, openssl@4,
      llhttp and pkgconf, and kept the outdated cmake. If it lists more, give each extra its own
      step before 3.7, or stop and ask in the thread if one is a heavy build (rust, llvm, go).
- [x] 3.3 With 13 GiB free, run `brew upgrade --dry-run openssl@4` (only ca-certificates, a prebuilt
      bottle for every platform, may come along), then `brew upgrade openssl@4`; verify
      `$(brew --prefix openssl@4)/bin/openssl version` prints 4.1.1 and
      `brew linkage --test libgit2 libssh2` reports nothing broken.
- [x] 3.4 With 13 GiB free, `brew upgrade --dry-run pkgconf`, then `brew upgrade pkgconf`; verify
      `pkgconf --version` prints 3.0.11.
- [x] 3.5 With 13 GiB free, `brew upgrade --dry-run pcre2`, then `brew upgrade pcre2`; verify
      `brew list --versions pcre2` shows 10.49 and `rg --version` and `git --version` run.
- [x] 3.6 With 13 GiB free, `brew upgrade --dry-run libunistring`, then `brew upgrade libunistring`;
      verify `brew list --versions libunistring` shows 1.5 and `wget --version` runs.
- [x] 3.7 Check that `/usr/local/Cellar/llhttp/9.4.3` exists. With 13 GiB free, run
      `brew upgrade libgit2` in a tab of its own; it builds llhttp, then libgit2. Until it ends, run
      nothing that loads libgit2: not `ls` (eza), `cat` (bat), `git diff` (delta), lazygit or
      tuicr; use `/bin/ls`, `/bin/cat` and `git --no-pager`. Verify `brew list --versions libgit2
      llhttp` shows 1.9.7_3 and 9.5.0, `otool -L $(brew --prefix libgit2)/lib/libgit2.1.9.dylib`
      names `libllhttp.9.5.dylib`, `delta --version`, `bat --version`, `eza --version` and
      `tuicr --version` run, and `brew linkage --test libgit2` reports nothing broken.
- [x] 3.8 (not needed: 3.7 passed) Only if 3.7 fails: run `brew list --versions libgit2`. If it still shows 1.9.7_2 (the
      old libgit2 needs `libllhttp.9.4.dylib`), run
      `ln -sfn ../Cellar/llhttp/9.4.3 /usr/local/opt/llhttp` and verify `delta --version`,
      `bat --version`, `eza --version` and `tuicr --version` run again. If it shows 1.9.7_3, leave
      the link alone: the new libgit2 needs 9.5. Either way stop: do not touch the work Mac, and
      report in the thread.

## 4. Intel Mac: the group

Before each `brew-upgrade-pinned <pkg>` below, run `brew unpin <pkg> && brew upgrade --dry-run
<pkg>`. If it lists anything besides `<pkg>` (rust and cmake are outdated and have no bottle), run
`brew pin <pkg>`, upgrade each extra alone with 13 GiB free, then continue.

- [x] 4.1 With 13 GiB free, `brew-upgrade-pinned git`; verify `git --version` prints 2.56.1,
      `zsh -ic 'which -a git'` lists brew's git first and `brew list --pinned` lists git.
- [x] 4.2 With 13 GiB free, `brew-upgrade-pinned git-delta`; verify `delta --version` prints 0.23.0
      and `git diff` in a repository with changes renders as before.
- [x] 4.3 Byte check (design decision 4). In a scratch repository with an added, a deleted, a
      renamed, a moved-code and a binary change, compare
      `git diff --color=always | delta --config ~/.config/delta/lazygit.gitconfig --paging=never
      --width 120` with `git diff --color=always | delta --side-by-side=false --navigate=false
      --paging=never --width 120`, with `OSC1717` unset and with `OSC1717=1`; `cmp` each pair. The
      colour is what makes git mark moved code, which Catppuccin's map-styles restyle. Repeat with
      `side-by-side = 140` set for the moment (`git config --global delta.side-by-side 140`), then
      restore it with `chezmoi apply ~/.gitconfig` and verify `chezmoi status` is clean. If any
      pair differs, keep `lazygit.gitconfig`, report in the thread and wait.
- [x] 4.4 With 13 GiB free, `brew-upgrade-pinned lazygit` (go 1.27.4 is installed and current);
      verify `lazygit --version` prints 0.67.0, lazygit opens with no update menu, authors show in
      Lavender, a focused diff (Enter on a file) keeps delta's Catppuccin rendering and stages a
      single line, and `chezmoi status` is clean afterwards.
- [x] 4.5 With 13 GiB free, `brew-upgrade-pinned tuicr`; verify `tuicr --version` prints 0.30.0,
      `tuicr -w` wraps a long line and `brew list --pinned` lists tuicr.
- [x] 4.6 Run `git lg --all` in monolab (5 roots) and look at the rows next to each indented root.
      If any row is wider than 8 lanes, stop and ask in the thread.
      2026-12-06: two rows reach lanes 9 and 10, beside three old `refs/air-checkpoints` roots
      that only `--all` shows. Asked in the thread; the answer was to leave it as it is.
- [x] 4.7 Run `brew linkage --test libgit2 libssh2 git-delta tuicr bat eza rust`; it reports nothing
      broken.
      2026-12-05: nothing broken. It exits 1 only for bat's "Undeclared dependencies with
      linkage: libgit2": bat 0.26.1 links libgit2, which the current bat 0.27.0 formula no longer
      declares. Group 7's bat upgrade clears it.
- [x] 4.8 (nothing failed) If any step of groups 3 and 4 fails, stop: do not touch the work Mac, and report in the
      thread.

## 5. Work Mac

- [x] 5.1 `brew upgrade --dry-run libgit2`, then `brew upgrade libgit2` (bottles); verify
      `brew list --versions libgit2 llhttp` matches the Intel Mac and `delta --version`,
      `bat --version` and `eza --version` run.
- [x] 5.2 Upgrade pcre2 and libunistring alone if outdated, then `brew-upgrade-pinned git`; verify
      `zsh -ic 'which -a git'` lists brew's git first and `git --version` prints 2.56.1.
      2026-12-06: `brew upgrade libunistring` also upgraded its 7 outdated dependents and their
      dependencies (glib, harfbuzz 14→15, cairo, pango, librsvg, fontconfig, chafa and 11 more), all
      group 12 formulae. Linkage is clean; rsvg-convert and chafa render and mdfried starts. The
      Intel Mac still has the old versions.
- [x] 5.3 `brew-upgrade-pinned git-delta`, then `brew-upgrade-pinned lazygit`; verify as in 4.2 and
      4.4.
- [x] 5.4 Check no tuicr process runs, delete `~/.local/bin/tuicr`, then `brew install tuicr` and
      `brew pin tuicr`; verify `which -a tuicr` lists only brew's binary, `tuicr --version` prints
      0.30.0 and `brew list --pinned` lists tuicr.
- [x] 5.5 `brew cleanup llhttp pcre2`; verify `brew list --versions llhttp pcre2` shows one version
      of each.
- [x] 5.6 Verify `brew list --versions` for the ten formulae of 1.1 matches the Intel Mac, except
      openssl@4 and pkgconf if the work Mac did not need them, and `brew linkage --test libgit2`
      reports nothing broken.
      2026-12-06: the current versions match; the work Mac has no pkgconf.

## 6. PR 2: config only the new versions accept

- [x] 6.1 Set the git, git-delta, lazygit and tuicr rows in `.chezmoitemplates/brew-versions` to the
      versions installed on the Intel Mac; `bun test` passes.
      2026-12-06: each of the 23 test files passes on its own (592 tests). The full `bun test` run
      hangs idle on the Intel Mac, as it did before PR 1.
- [x] 6.2 In `dot_gitconfig.tmpl` set `side-by-side = 140`; after the apply in 6.6 verify `git diff`
      is side-by-side in a terminal of 140 columns or more and unified in a narrower tmux pane.
- [x] 6.3 Only if 4.3 passed:
      - set the lazygit renderer to `delta --side-by-side=false --navigate=false --paging=never`;
      - delete `dot_config/delta/lazygit.gitconfig` and add `.config/delta/lazygit.gitconfig` to
        `.chezmoiremove` with a comment;
      - `git mv dot_config/lazygit/config.yml.tmpl dot_config/lazygit/config.yml`;
      - write the `g` command as the literal `{{.SelectedFile.Name | quote}}`;
      - rewrite the renderer and escaping comments (experiments:writing-comments skill).
      Verify `rg '\{\{ "' dot_config/lazygit` finds nothing, and that the new file differs from the
      deployed `~/.config/lazygit/config.yml` only in the renderer line and the comments.
- [x] 6.4 In `dot_config/tuicr/config.toml` add `compact_folders = true` and
      `ignore_whitespace = "auto"` among the top-level keys, above `comment_types`, and
      `code_context = true` inside `[export]`. Verify tuicr starts without a config warning, the
      file tree joins single-child folders, and `tuicr -w --stdout` after one comment carries a
      `diff` block.
      2026-12-06: checked before the merge with the new file through a temporary
      `XDG_CONFIG_HOME`. The work Mac's byte check (4.3) also passes with its own `~/.gitconfig`.
- [x] 6.5 Update `docs/manual.html` (update-manual skill: delta's 140-column threshold, the lazygit
      renderer, the tuicr keys) and check `README.md` with update-readme; if 6.3
      ran, verify `rg lazygit.gitconfig docs README.md dot_config` finds nothing.
- [x] 6.6 Add the second layer with `gh stack`, open PR 2 and merge it after CI passes. Run
      `chezmoi update` on both hosts and verify: `~/.config/delta/lazygit.gitconfig` is gone (if 6.3 ran),
      `brew list --pinned` lists git, git-delta, lazygit and tuicr, the install script prints no
      drift warning for them, lazygit's diff is themed, and `chezmoi status` is clean after
      starting lazygit.
      2026-12-06: PR 2 is pabloimrik17/dotfiles#295. `gh stack add` refused a stack whose only
      layer had merged, so PR 2 is a new stack on main. On both hosts `git diff` is side-by-side at
      140 and 160 columns and unified at 139 and 100. On the work Mac the three drifted files were
      skipped: the group's files went in with a targeted `chezmoi apply` and `side-by-side = 140`
      with `git config --global`. The install script ran on both hosts with no drift warning for
      the four tools; its gh extension, GUI app, Mela, Codex plugin and skills.sh prompts were
      declined.

## 7. Records

- [x] 7.1 Run `openspec validate brew-update-2026-12-git --strict`; it passes.

## Workflow follow-up

- Archive the change after PR 2 merges and both hosts show no drift.
- Close agentic-task-3x6d.9 and publish the Beads data.
