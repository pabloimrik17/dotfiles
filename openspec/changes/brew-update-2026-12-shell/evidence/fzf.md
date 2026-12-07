# fzf 0.74.4 → 0.75.0

Host facts (this host): Intel x86_64, macOS 15.8.3, fzf 0.74.4 (Homebrew, `poured_from_bottle: false`), pinned in brew. Both hosts on 0.74.4.

## Range read

| Release | Date | Source |
|---|---|---|
| 0.74.5 | 2026-10-11 | https://github.com/junegunn/fzf/releases/tag/v0.74.5 |
| 0.75.0 (target) | 2026-11-07 | https://github.com/junegunn/fzf/releases/tag/v0.75.0 |

Also read: CHANGELOG.md at v0.75.0 (matches release bodies); `gh api compare v0.74.4...v0.75.0` (26 commits, 41 files); GHSA-7rj6-7pqx-v7rm and GHSA-w6x2-f5m4-xw82 advisory text; `shell/key-bindings.zsh`, `src/options.go`, `src/terminal.go`, `src/tui/tui.go`, `src/tmux.go` at v0.75.0.

Newer than target: no release. `master` is 10 commits ahead of v0.75.0 (unreleased): inline-right info fix (#4954), one-line picker prompt fix, Terminal.app bracketed-paste query off, bash CTRL-R dup fix, Kitty image preview in tmux popups, vim popup sizing, CI bumps. Not reviewed.

## Findings

| # | Finding | Class | Lands in | Evidence |
|---|---|---|---|---|
| 1 | GHSA-7rj6 (0.74.5): zsh `**` completion FIFO moved from predictable `${TMPDIR:-/tmp}/fzf-complete-fifo-$$` to a `mktemp -d` dir; `mkfifo` failure now checked | nothing-to-do (arrives with upgrade; best reason to upgrade) | the tool | compare patch `shell/completion.zsh` (3 hunks). We load completion.zsh via `source <(fzf --zsh)` (dot_zshrc.tmpl:153). macOS exposure low when `TMPDIR` is set (launchd default): `getconf DARWIN_USER_TEMP_DIR` → `/var/folders/…/T/`, `drwx------ etherless`. Contexts without `TMPDIR` (and Linux hosts) fall back to shared `/tmp` |
| 2 | GHSA-w6x2 (0.74.5): `bin/fzf-tmux` attached `-l50` size reached bash arithmetic | nothing-to-do | the tool | No repo use of `fzf-tmux`, `--tmux`, `--popup`, `FZF_TMUX*` (rg). Host `zsh -ic`: `FZF_TMUX`/`FZF_TMUX_OPTS` unset, so `__fzfcmd` (key-bindings.zsh:84-87) runs plain `fzf`. Formula still installs `bin/fzf-tmux` |
| 3 | `--popup` no longer unzooms a zoomed pane on tmux 3.8 (0.74.5) | nothing-to-do (see candidate A) | none | tmux.go: `new-pane -A` when `list-commands new-pane` shows `-A`. Only on the floating-pane path, which our explicit `--border` skips (tmux.go:222-235) |
| 4 | Escape-sequence fixes: unknown sequence leaking into the query; key lost when it shares a read with a sequence (0.74.5) | nothing-to-do (benefit) | none | release notes; `src/tui/light.go` +214/-34 |
| 5 | `focus` event fires after `reload` at the same position (0.74.5) | nothing-to-do | none | no `focus:`/`reload` bindings in repo |
| 6 | `--gap-line` grapheme fix (0.74.5) | nothing-to-do | none | option unused |
| 7 | `change-nth`/`change-with-nth` rotate to the value after the current one; `transform-nth`/`transform-with-nth` (and `bg-`) no longer split output on `\|`; empty value restores default `--nth`, invalid non-empty ignored (0.75.0) | breaking (upstream), no impact here | none | Verified in terminal.go patch (`nextValue`, `resolve`: empty → `t.nth`; split only for `actChangeNth`/`actChangeWithNth`). Repo rg for `change-nth|transform-nth|with-nth|info-command` (outside archives): only static `--with-nth=2.. --delimiter='\|'` in the mas picker (run_onchange_install-packages.sh.tmpl:1607), which the change does not touch |
| 8 | `{change,transform,bg-transform}-info-command` actions (0.75.0) | nothing-to-do (weak candidate, below) | none | options.go action regex + `isExecuteAction`; terminal.go `actChangeInfoCommand` |
| 9 | `--no-sort` respected in filter mode with `--sync`/`--tac`/`--bench` (0.75.0) | nothing-to-do | none | pickers use `--no-sort` interactively, never `--filter` |
| 10 | `--walker=follow` symlink fix across multiple `--walker-root` (0.75.0) | nothing-to-do | none | Ctrl+T/Alt+C use fd via `FZF_CTRL_T_COMMAND`/`FZF_ALT_C_COMMAND` (key-bindings.zsh:74,106); `**<TAB>` walker uses one root |
| 11 | Data races in preview and result cache fixed (0.75.0) | nothing-to-do (benefit; every picker previews) | none | matcher.go, terminal.go patches |
| 12 | `--listen` O(n²) parse fix; Windows `--with-shell`/MSI; Vim; nushell 0.116.1 floor | nothing-to-do (unused) | none | release notes |
| 13 | Shell integration vs tv wrapper and atuin | nothing-to-do | none | `key-bindings.zsh` byte-identical v0.74.4↔v0.75.0; completion.zsh diff is the FIFO hunk only; `fzf_default_completion` (read by tv's `_tv_smart_autocomplete`) untouched. Our wrapper calls `fzf-file-widget` (unchanged). Host bindings: `^T` tv-smart-autocomplete, `^R` atuin-search, `^[c` fzf-cd-widget |
| 14 | Option and color names we pass | nothing-to-do | none | `src/tui/tui.go` not in the compare file list → no color slot added/renamed/re-defaulted; options.go diff = 3 new actions + `maskActionContents` rewrite → no option renamed/removed. Picker path: generic `transform` unchanged, `FZF_SELECT_COUNT` still exported (terminal.go:1478) |
| 15 | Version row | nothing-to-do | dotfiles (brew-versions row) + the tool (pinned) | `.chezmoitemplates/brew-versions:32` `"fzf\|0.74.4"` → `0.75.0`. fzf is `brew pin`ned on this host: unpin/upgrade/re-pin is an owner action |

DATF, monolab, knowledge, agentic-task: unaffected by this range.

## Config values equal to defaults (at v0.75.0)

- `--preview-window=right:60%` (FZF_DEFAULT_OPTS, dot_zshrc.tmpl:166): `right` is the default position (`defaultPreviewOpts`: `position: posRight`, options.go:717); `60%` is not (default `sizeSpec{50, true}`, :718). Equivalent: `--preview-window=60%`. Pre-dates this range.
- Everything else differs from the default:
  - `--height 40%`: no Height in `defaultOptions` (full screen). `--layout=reverse`: default `layoutDefault` (:761). `--border`: default BorderShape undefined → `BorderNone` (:3720-3722).
  - Colors vs Dark256 + `InitTheme` fallbacks (tui.go:1162-1185, 1296-1346): `fg+` falls back to 254, `hl+` to 151, `label` to 145, `border` to 59, `selected-bg` to list-bg/bg. None equals our hex, and none inherits our `fg`/`hl`, so all 15 slots are load-bearing.
  - `ctrl-/:toggle-preview` overrides the default `ctrl-/` = `toggle-wrap-word` (terminal.go:905, same at 0.74.4); `alt-/` still toggles wrap.
- Not redundant: `FZF_CTRL_T_COMMAND="$FZF_DEFAULT_COMMAND"`. Unset, key-bindings.zsh:74 sets `FZF_DEFAULT_COMMAND=` and Ctrl+T falls to the built-in walker (file+dir, no `.git` exclude, no .gitignore). Same for ALT_C.
- Related, not a tool default: `FZF_CTRL_T_OPTS` repeats the `FZF_DEFAULT_OPTS` preview verbatim; `__fzf_defaults` (key-bindings.zsh:46-49) already feeds `FZF_DEFAULT_OPTS` to Ctrl+T before `FZF_CTRL_T_OPTS`. The markdown-viewer spec mandates both, so dropping it is a spec decision. `--height 40%`/`--layout=reverse` repeat what the widgets pass but also govern direct `fzf` → keep.

## Candidates worth a decision

A. **fzf in a tmux popup for Ctrl+T / Alt+C.** Add `--popup` (e.g. `--popup=center,80%`) to `FZF_CTRL_T_OPTS` and `FZF_ALT_C_OPTS` in dot_zshrc.tmpl.
   - Ignored outside tmux: `useTmux()` needs `$TMUX` and `--popup` after `--height` (options.go:4454-4456). The `*_OPTS` vars come last, so this holds.
   - Not `FZF_TMUX`/`FZF_TMUX_OPTS`: those route through `bin/fzf-tmux` (key-bindings.zsh:84-87), the GHSA-w6x2 script.
   - Not `FZF_DEFAULT_OPTS`: it would also pop the install-script cask/mas pickers and every direct `fzf`.
   - Our explicit `--border` → `defaultBorderShape` = `tui.DefaultBorderShape` = `BorderRounded` on macOS (src/tui/dummy.go:20, `//go:build !tcell && !windows`; tcell.go's `BorderSharp` is Windows/tcell only) → `nativeBorder()` false → fzf uses `display-popup` (fzf-drawn Catppuccin border), not a floating pane (tmux.go:212-235). The 0.74.5 zoom fix only matters if `border-native` is added.
   - Ctrl+T would be split: empty prompt → `fzf-file-widget` → popup; text typed → tv wrapper path → tv, inline as today. Alt+C → popup.
   - Touches: dot_zshrc.tmpl, docs/manual.html fzf table, zsh-config / television-shell-integration specs (Ctrl+T empty-prompt scenario).
B. **`change-info-command` in the cask/mas pickers.** Could show a mode or selected-count line. `--multi` already shows the count in the info line → little value. Recommend drop.
C. **Stale `~/.fzf.zsh` / `~/.fzf.bash` on this host** (Oct 2025 install-script shims, hard-code `/usr/local/opt/fzf/bin`). Nothing sources them: zshrc doesn't, and there is no ~/.bashrc/.bash_profile. The inline-fzf-init proposal called them "harmless but no longer sourced". Options: delete by hand (live host config), add to `.chezmoiremove` (dotfiles), or leave.
D. **Trim `right:`** from `--preview-window` (owner default rule).

## Formula / build facts (homebrew-core `Formula/f/fzf.rb`, HEAD 129df3a3e0)

- `url` v0.75.0 tarball, `revision`: none, `compatibility_version 1`, license MIT.
- Bottles: arm64_golden_gate / arm64_tahoe / arm64_sequoia / arm64_linux / x86_64_linux. **No x86_64 macOS bottle** (none at 0.74.4 either, f2750d5d5f). The Intel host builds from source (its 0.74.4 receipt: `poured_from_bottle: false`).
- Build dep: `go` only. go.mod needs `go 1.23.0`. Host go 1.27.4 (source-built, unpinned, not on request) = current `go.rb` stable 1.27.4, which also has no x86_64 macOS bottle. Today no go rebuild is needed; if go.rb moves before the upgrade, the fzf build may pull a go source build first (not verified).
- `CGO_ENABLED=1` on macOS → needs CLT/clang: host has `/Library/Developer/CommandLineTools` (CLT 26.3). The 0.74.4 source build already succeeded on this host. `uses_from_macos "ncurses"`. No runtime deps.
- `deny_network_access!` + `def fetch; go mod download`: modules download in the fetch phase, before the sandboxed build.
- Installs: `fzf` binary (ldflags version/revision), man pages `fzf.1`/`fzf-tmux.1`, `bin/fzf-tmux`, `bin/fzf-preview.sh`, `install`/`uninstall` into prefix, `shell/{key-bindings,completion}.{bash,zsh}` + `key-bindings.fish` under `prefix/shell` (deliberately not in standard completion dirs), `plugin/fzf.vim`. Our `source <(fzf --zsh)` uses the binary-embedded scripts, not these files.
- Homebrew Support-Tiers.md: Intel macOS is Tier 3 (no new Intel bottles; Intel support removed in or after Sept 2027).

## Open questions for the owner

1. Candidate A: put Ctrl+T/Alt+C in a tmux popup via `--popup` in `FZF_CTRL_T_OPTS`/`FZF_ALT_C_OPTS`? (Ctrl+T currently opens inline at 40% height.)
2. Candidate D: drop the default `right:` from `--preview-window=right:60%`?
3. Candidate C: delete the stale `~/.fzf.zsh`/`~/.fzf.bash` (by hand, or via `.chezmoiremove`)?
4. Keep the spec-mandated duplicate preview in `FZF_CTRL_T_OPTS`, or drop it and amend the markdown-viewer spec?
