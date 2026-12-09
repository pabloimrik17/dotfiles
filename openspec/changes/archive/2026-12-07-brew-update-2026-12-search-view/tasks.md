# Tasks

Run every brew command through `zsh -ic '…'` (rule R10), with `HOMEBREW_NO_AUTO_UPDATE=1` except in
1.1. On the work Mac, work in a tab you open and close in its Dotfiles Rex session (rule R5). Set
`DOTFILES_BREW_SYNC=no` on every `chezmoi update`; on the work Mac apply only this group's files
with `chezmoi apply --no-tty <paths>` (Beads memory work-mac-chezmoi-local-drift). No other apply
of the cycle runs at the same time (rule R6). "13 GiB free" means `df -g /System/Volumes/Data`
shows at least 13 available. Steps marked "Owner:" need the owner; ask in the inbox thread
"Brew 2026-12 · Search and view" and wait.

## 1. Before anything changes

- [x] 1.1 On both hosts run `brew update && brew outdated`; confirm brew offers fd 10.5.2, glow
      3.1.0, bat 0.27.0 and ripgrep 16.0.0. If any moved, review the new releases as in design.md,
      including what else could interest us, send anything breaking or worth adopting to the
      thread and wait.
- [x] 1.2 Confirm the work Mac is reachable through Rex; if not, stop and ask in the thread (rule R4).

## 2. Intel Mac

For each package: `brew unpin <pkg> && brew upgrade --dry-run <pkg>`. For fd, glow and bat the
dry-run may list only that package; for ripgrep it may also list asciidoctor, ruby, libyaml and
libtool (design decision 4). If it lists anything else, `brew pin <pkg>`, stop and ask. Then, with
13 GiB free, `brew-upgrade-pinned <pkg>` and verify `brew list --pinned` lists it.

- [x] 2.1 fd. Verify `fd --version` prints 10.5.2. In a new shell, Alt+C and Ctrl+T on an empty
      prompt list directories and files, hidden ones included and `.git` excluded.
- [x] 2.2 glow. Verify `glow --version` prints 3.1.0 and `glow README.md | head` renders. Owner, in
      Ghostty outside tmux: a `.md` file in the fzf preview (Ctrl+T) and in `tv markdown` shows its
      links as readable text; `md` on a directory opens the TUI, and a document with a local image
      shows it. If television draws the links badly, report it in the thread (design decision 6).
- [x] 2.3 bat, with the cache rebuilt in the same command:
      `brew-upgrade-pinned bat && bat cache --build`. Verify `bat --version` prints 0.27.0 and
      `cat README.md` shows Catppuccin Mocha colours with no cache error. In `tv rg-edit` the
      preview has line numbers and the matched line highlighted. `git diff` through delta is
      unchanged.
- [x] 2.4 ripgrep. Before the upgrade check 13 GiB free; the upgrade builds libyaml, libtool, ruby
      and asciidoctor first. Verify `rg --version` prints 16.0.0 with PCRE2, `rgi`, `rgf` and
      `rgl` return matches in this repository, and `tv rg-edit` lists `file:line:content` entries.
- [x] 2.5 `brew uninstall asciidoctor`, then `brew autoremove --dry-run`: remove ruby, libyaml and
      libtool only if listed, and nothing else without asking in the thread.
- [x] 2.6 If any step of group 2 fails, stop: do not touch the work Mac, and report in the thread.
      Overridden: only the 2.5 cleanup failed, after all four upgrades; the work Mac went ahead
      and the thread was told.

## 3. Work Mac

- [x] 3.1 For each of fd, glow, bat and ripgrep, in that order: the dry-run as its own step,
      reading "Would upgrade N dependents"; stop if it lists anything outside this group. Then
      `brew-upgrade-pinned <pkg>` (bottles; for bat, `&& bat cache --build` in the same command)
      and verify as in 2.1 to 2.4.
- [x] 3.2 Verify `brew list --versions ripgrep fd bat glow` matches the Intel Mac.

## 4. Dotfiles PR, after both hosts upgrade

Use the experiments:writing-comments skill for every comment touched.

- [x] 4.1 `.chezmoitemplates/brew-versions`: set the ripgrep, fd, bat and glow rows to the versions
      installed on the Intel Mac.
- [x] 4.2 `dot_zshrc.tmpl`: in the `FZF_DEFAULT_OPTS` preview replace `--style=numbers` with `-n`;
      in `_update_extra_catppuccin` delete the bat download and the final `bat cache --build`,
      keeping the other three downloads chained.
- [x] 4.3 `run_onchange_install-packages.sh.tmpl`: delete the "Bat theme: Catppuccin Mocha" block
      and the three "Bat theme" lines of the non-macOS instructions. Adjust any test in `tests/`
      that asserts them.
- [x] 4.4 `docs/manual.html` and `README.md` (update-manual and update-readme skills): anything
      that describes the bat theme download or its cache rebuild.
- [x] 4.5 `zsh -n` on the rendered `~/.zshrc` (`chezmoi execute-template < dot_zshrc.tmpl`),
      `bun test`, and `openspec validate brew-update-2026-12-search-view --strict` pass.
- [x] 4.6 Open the PR and merge it.

## 5. After the merge, both hosts

- [x] 5.1 `chezmoi update` (Intel) or the pull plus a path-limited `chezmoi apply --no-tty` of
      `~/.zshrc` and the install script (work Mac). Confirm no drift warning for the group.
- [x] 5.2 Before deleting, compare `bat --no-custom-assets README.md` with `bat README.md` by eye:
      same Catppuccin Mocha colours. On a visible difference, stop and ask in the thread.
- [x] 5.3 Intel Mac: delete `~/.config/bat/themes/Catppuccin Mocha.tmTheme`, run
      `bat cache --clear`, and verify `cat README.md` keeps its colours and `~/.cache/bat` holds
      no `themes.bin`.
- [x] 5.4 Work Mac: delete only `Catppuccin Mocha.tmTheme`, keep `tokyonight_night.tmTheme`, run
      `bat cache --build`, and verify `cat README.md` keeps its colours.
- [x] 5.5 In a new shell on each host: a non-Markdown file in the Ctrl+T preview shows line
      numbers; `update-extra` runs its Catppuccin step without touching bat.
- [x] 5.6 Archive the change.
