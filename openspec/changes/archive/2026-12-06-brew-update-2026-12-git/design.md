# Design

## Context

See proposal.md for motivation. State measured on 2026-12-04 and 2026-12-05, nothing upgraded:

|                     | Intel personal Mac (reference host)  | Work Mac (arm64)                           |
| ------------------- | ------------------------------------ | ------------------------------------------ |
| git                 | 2.55.0, pinned                       | 2.55.0, pinned; Apple Git 2.54.0 runs      |
| git-delta           | 0.19.2, pinned                       | 0.19.2, pinned                             |
| lazygit             | 0.65.0, pinned                       | 0.65.1, pinned                             |
| tuicr               | 0.25.0, pinned                       | 0.26.0 in `~/.local/bin`, no formula       |
| libgit2             | 1.9.7_2                              | 1.9.7                                      |
| llhttp              | 9.4.3                                | kegs 9.4.3 and 9.4.4                       |
| pcre2               | 10.47_1                              | kegs 10.48 and 10.49                       |
| libunistring        | 1.4.2                                | 1.4.2                                      |
| openssl@4, pkgconf  | 4.0.3, 3.0.10                        | not checked                                |
| Free disk           | 5 GiB                                | not a constraint (bottles)                 |

- None of the target versions has an x86_64 macOS bottle. On the Intel Mac every formula in the group
  builds from source, and the epic requires 13 GiB free before each build.
- On the work Mac `/opt/homebrew/bin` reaches PATH only through `/etc/paths.d/homebrew`, after
  `/usr/bin`, and `dot_zshrc.tmpl` runs no `brew shellenv`. Apple's git, ruby, python3, bash and
  openssl therefore win over brew's. The install script's `command -v tuicr` check found the
  `~/.local/bin` copy, so brew never installed or pinned tuicr there, and the freeze cannot see it.
- On the Intel Mac go 1.27.4 is current (lazygit 0.66.2 needs Go 1.26). rust 1.99.1 and cmake 4.4.4
  are outdated and have no bottle. The libgit2 dry run keeps cmake because its compatibility version
  matches; a dry run before each pinned upgrade checks rust the same way.
- `dot_config/lazygit/config.yml.tmpl` is a template only for the delta path
  (`{{ .chezmoi.homeDir }}`) and for escaping lazygit's own `{{.SelectedFile.Name | quote}}`.

## Goals / Non-Goals

**Goals:**

- Both hosts on the target versions, with the freeze recording them.
- No chezmoi drift at any point: no lazygit migration rewrites a managed file.
- Every changed default either adopted, kept as before, or accepted on purpose.

**Non-Goals:**

- Non-interactive shells on the work Mac still resolve Apple git (agentic-task-zsdv).
- A warning for every shadowed package in the install script (agentic-task-3x6d.28).
- bash, openssl@4's other consumers and mise are other groups' work (6, 9, 10; notes left there).
- Anything in the knowledge base.

## Decisions

Decided in the grill of agentic-task-3x6d.8 on 2026-12-05 (chat rounds 1–2 and the Inbox thread
"Brew 2026-12 · Git").

1. **Two stacked PRs.** PR 1 lands before any upgrade and holds only changes the current versions
   accept. PR 2 lands after both hosts upgrade and holds what only the new versions understand.
    - Alternative: one PR after the upgrades. Rejected: lazygit 0.66 migrates `gui.authorColors` on
      its first start and rewrites the managed file before the PR could land.
    - Alternative: everything before. Rejected: delta 0.19 rejects `--side-by-side=false`, and tuicr
      0.25 does not know the new keys.
2. **lazygit in PR 1: `gui.theme.authorColors` and `update.method: never`.** The lazygit dossier
   says the key move must ship with the bump, because 0.65 ignores the nested key. The owner
   accepted the trade: between PR 1 and each host's upgrade, commit authors show lazygit's default
   colour instead of Lavender. `never` stops the startup menu; 0.67 still checks for releases and
   may show a corner note, and no value turns the check off.
3. **Upgrade order.** On the Intel Mac: openssl@4, pkgconf, pcre2, libunistring, libgit2 (which
   brings llhttp), git, git-delta, lazygit, tuicr, one build at a time. delta goes
   before lazygit: lazygit 0.66 keeps delta's rendering in the focused, stageable diff only when
   delta speaks OSC 1717 (0.20+). The work Mac follows the same order with bottles.
4. **lazygit renders through delta with flags; `dot_config/delta/lazygit.gitconfig` goes.** The
   renderer becomes `delta --side-by-side=false --navigate=false --paging=never`, which reads
   `~/.gitconfig` and its Catppuccin include. The config then has nothing for chezmoi to expand, so
   `config.yml.tmpl` becomes `config.yml` and the `g` command loses its escaping. `.chezmoiremove`
   deletes the deployed file on both hosts.
    - Gate: before PR 2, with brew's delta 0.23 on the Intel Mac, the old and the new command must
      give byte-identical output. 0.21 reworked how command-line switches combine with a theme,
      which is exactly what the new command does.
    - Alternative: keep the file and only correct the spec's "not viable" sentence. This is the
      fallback if the gate fails.
5. **`side-by-side = 140` in `~/.gitconfig`.** Below 140 columns, delta 0.21+ shows the unified
   view, so split tmux panes, the worktrunk picker and gh-dash previews stop squeezing two columns.
    - Alternative: `hunk,140` (decide per hunk). Rejected as harder to predict.
6. **`fetch.followRemoteHEAD = always`, in PR 1.** git 2.55 ignores the key; 2.56 accepts the value
   without a warning. DATF's review team reads `origin/HEAD` to pick a base. No repo is stale
   today (7 checked), so this guards a future default-branch rename.
7. **`log.graphIndent` keeps git's default (on).** It separates unrelated roots, as in
   agentic-task, where `40ba134 dolt remote info` looks like a child of `65fb985` but is a separate
   root. From the source, the extra row above an indented root may print past `--graph-lane-limit`;
   the apply checks `git lg` on monolab, which has 5 roots, and stops if a row goes past 8 lanes.
8. **lazygit `commitGraphStyle` stays `auto`.** Inside tmux lazygit sees tmux, not Ghostty, and
   picks `classic`; `detailed` through tmux was not tested.
9. **On the Intel Mac, `brew upgrade libgit2`, never `brew upgrade llhttp` alone.** llhttp 9.5.0
   renames its library. A lone llhttp upgrade relinks nothing, because brew skips source builds of
   dependents, and its cleanup deletes 9.4.3. Upgrading libgit2 upgrades llhttp as a dependency
   without cleanup, so 9.4.3 stays on disk as the way back. Stored as the Beads memory
   `brew-intel-soname-rename-upgrade-order` and a note on the epic.
10. **The work Mac's git: prepend only the git keg bin** in `dot_zshrc.tmpl` (spec `zsh-config`).
    - Alternative: `brew shellenv`. Rejected: it would also move ruby, python3, bash and openssl
      ahead of macOS's, which nobody reviewed.
11. **The work Mac's tuicr moves to the pinned formula.** The `~/.local/bin` copy never updates
    and the freeze never sees it. `GLOSSARY.md` names the class (**Shadowed package**), and
    agentic-task-3x6d.28 makes the install script warn about it.
12. **tuicr keys, chosen from real 0.30 captures:** `wrap = true` in PR 1 (0.25 already reads it);
    `code_context = true`, `compact_folders = true` and `ignore_whitespace = "auto"` in PR 2. The
    rest (`session_header`, `q_quits`, `pr_search`, `minimal_ui`, `file_list_position`, turning
    `word_diff` off) stay at their defaults. Top-level keys go above `comment_types`;
    `code_context` goes inside `[export]`.
13. **openssl@4 4.1.1 and pkgconf 3.0.11 come with this apply on the Intel Mac.** libgit2 _3
    forces them: the installed receipts predate their new `compatibility_version`. Their library
    names do not change. Group 9 was told.
14. **Not adopted:** `git add --resolved` in the manual (a habit, nothing to configure), pinning the
    tuicr skill, delta's TUI, `tuicr pr` without a target, `git branch --delete-merged` (it cannot
    see squash merges).
15. **Spec shape.** The validator rejects a MODIFIED description over 500 characters that grows.
    `code_context` is therefore its own requirement, and the tuicr skill's vocabulary requirement
    is rewritten shorter while keeping its meaning.

## Changelog dossier

Read on 2026-12-05 from primary sources: release notes, changelogs, source and docs at the release
tags, and Homebrew formula history. The range starts at the oldest version on either host. Classes:
adopt, simplify, remove a workaround, breaking, nothing to do. Lands: dotfiles, host config, the
tool itself, DATF, monolab, knowledge, agentic-task. Nothing found lands in monolab or knowledge.

### git 2.55.0 → 2.56.1

Read: release notes 2.55.1, 2.56.0, 2.56.1 (and 2.50.2 for the CVE text), `BreakingChanges.adoc`
(unchanged in range), 39 doc files diffed between the tags, `graph.c`, `builtin/fetch.c`, and
`Formula/g/git.rb` history.

| Version        | Finding | Class | Lands |
| -------------- | ------- | ----- | ----- |
| 2.55.1, 2.56.1 | Six CVEs fixed: remote code execution on a recursive clone (CVE-2026-111760), unborn-HEAD path traversal, stack corruption merging a tag with more than 2 signatures, binary-patch out-of-bounds read, merge-buffer heap overflow, fast-import path reads. Both hosts are exposed on 2.55.0. | nothing to do: the reason for the upgrade | the tool itself |
| 2.55.1, 2.56.1 | fast-import's `rewrite-submodules-*` and `export-pack-edges` are refused by default. No fast-import use in dotfiles, DATF, agentic-task or monolab. | breaking, not hit | the tool itself |
| 2.56.0 | `log.graphIndent` (default on) indents parentless roots in `git log --graph`, changing `lg`, `gl` and the manual's example. From the source, the row above an indented root skips the lane-limit check. | breaking (display): kept, checked on monolab (decision 7) | dotfiles |
| 2.56.0 | `fetch.followRemoteHEAD` sets the default for every remote; `always` keeps `origin/HEAD` current. Only an invalid value warns. | adopt (decision 6) | dotfiles; DATF benefits |
| 2.56.0 | `git add --resolved` stages resolved paths, refusing leftover markers. | adopt as a habit; not in the manual | — |
| 2.56.0 | `git branch --delete-merged`, `--forked`, `branch.<name>.deleteMerged`. Squash merges plus `fetch.prune` leave nothing it can delete. | nothing to do | — |
| 2.56.0 | Config writes retry on a held lock (`core.configLockTimeout`, 1000 ms). Helps parallel agents writing the shared `.git/config`. | nothing to do | the tool itself |
| 2.56.0 | `-h`/`--help` exits 0 instead of 129; maintenance defaults raised (geometric repack 6700, rerere gc 512); DWIM checkout errors on an ambiguous remote match; `includeIf "worktree:"`; status and push advice; trailer parsing. Nothing here depends on the old behaviour; every repo has one remote. | nothing to do | the tool itself |
| 2.56.0 | osxkeychain links Rust when Rust is on; the formula keeps `NO_RUST=1`. zsh completion finds the subcommand after `-C`. | nothing to do | the tool itself |
| formula | No Intel bottle any more (2.55.0 was poured); arm64_sonoma bottle dropped too. Build deps gettext and pkgconf are installed. Brings pcre2 10.49. | nothing to do: one more source build | the tool itself |
| formula | curl dependency added in 2.56.0_2 and reverted in 2.56.1; openssl@4 on Linux only. No dylib in the keg. | nothing to do | — |
| 3.0 notices | `git whatchanged` goes (OMZ alias `gwch` already refuses to run), Rust becomes mandatory, `main` becomes the default branch (already set), `safe.bareRepository` becomes `explicit` (no bare repos found), sha256 and reftable defaults. | nothing to do yet | host config (OMZ), the tool itself |

Sources: https://github.com/git/git/blob/v2.56.0/Documentation/RelNotes/2.56.0.adoc,
https://github.com/git/git/blob/v2.56.1/Documentation/RelNotes/2.56.1.adoc,
https://github.com/git/git/blob/v2.55.1/Documentation/RelNotes/2.55.1.adoc,
https://github.com/git/git/blob/v2.56.1/Documentation/RelNotes/2.50.2.adoc,
https://github.com/git/git/blob/v2.56.1/Documentation/BreakingChanges.adoc,
https://github.com/git/git/blob/v2.56.1/Documentation/config/fetch.adoc,
https://github.com/git/git/blob/v2.56.1/graph.c,
https://github.com/Homebrew/homebrew-core/blob/c3feeab64a5b0ed3cd9de6ab9b7e88aa450ae4c5/Formula/g/git.rb.

### git-delta 0.19.2 → 0.23.0

Read: GitHub releases 0.20.0–0.23.0 (0.21.0 has a tag but no release page; 0.21.1 covers it), the
compare views, `Cargo.toml`, `cli.rs`, `set.rs` and the `--help` dump at both tags, PRs 2084, 2181,
2240, 2304, 2319, 2321, 2326, 2330–2332, 2360, and `Formula/g/git-delta.rb` history.

| Version | Finding | Class | Lands |
| ------- | ------- | ----- | ----- |
| 0.20.0+ | No Intel bottle: a cargo build of 327 crates (236 before). rust and pkgconf are installed. | nothing to do: source build | the tool itself |
| 0.20.0 | OSC 1717 diff-line metadata, emitted only when `OSC1717` is set. lazygit 0.66 needs it to keep delta's rendering when the diff is focused for staging. | adopt: delta before lazygit (decision 3) | the tool itself |
| 0.20.0 | Width comes from `$COLUMNS` first. Nothing here exports it. | nothing to do | the tool itself |
| 0.20.x | Decoration width fix, `git grep -h` parsing fix; 0.20.1 is a test-only release. | nothing to do | — |
| 0.21.0 | Switch flags accept `=false` (`--side-by-side=false`, `--navigate=false`). This removes the reason for `lazygit.gitconfig` and makes the spec's "not viable" sentence false. | simplify, remove a workaround (decision 4) | dotfiles |
| 0.21.0 | `side-by-side` takes `true`, `false`, a minimum width `N`, `hunk` or `hunk,N`. Old values still parse. | adopt: `side-by-side = 140` (decision 5) | dotfiles |
| 0.21.0 | With lazygit 0.66, side-by-side rows become stageable. | nothing to do: lazygit stays unified | — |
| 0.21.0 | Command-line switches now combine differently with a theme; switches set in gitconfig are unaffected. The new lazygit renderer passes switches with a theme. | nothing to do: covered by the byte check (decision 4) | dotfiles |
| 0.21.0 | `--color-only` (`interactive.diffFilter`) still forces unified. | nothing to do | — |
| 0.21.0 | Line-number fields take their line's style (Catppuccin's are foreground-only, so nothing shows); deleted files highlighted; `--show-config` lists every key; `DELTA_TERMINAL_COLOR_MODE` (not reached: dark is set). | nothing to do | the tool itself |
| 0.21.0 | Default cargo feature `gitu` adds an experimental TUI and 91 crates. | nothing to do: TUI not adopted | the tool itself |
| 0.19.2–0.23.0 | `--config` parsing and the silent fallback on an unexpanded `~` are unchanged. Irrelevant once the flags replace the file. | nothing to do | — |
| 0.22.0 | 💥 TUI config moves from `[delta-tui]` to `[delta]`. No TUI config here. | breaking, not hit | — |
| 0.22.0–0.23.0 | difftastic in the TUI, hyperlink suffix spacing, `map-styles` may name delta's styles, hidden `--agent-instructions`, `delta tui` subcommand, PyPI. | nothing to do | — |
| catppuccin/delta | All 21 keys of `catppuccin.gitconfig` still exist; the bundled bat crate is 0.26.1 at both tags; the live file matches upstream. | nothing to do | — |
| formula | Dependencies unchanged (libgit2, oniguruma); links `libgit2.1.9.dylib`. | nothing to do | — |

Sources: https://github.com/dandavison/delta/releases (0.20.0 to 0.23.0),
https://github.com/dandavison/delta/pull/2326, https://github.com/dandavison/delta/pull/2304,
https://github.com/dandavison/delta/blob/0.23.0/manual/src/full---help-output.md,
https://github.com/dandavison/delta/blob/0.23.0/src/features/diff_line_metadata.rs,
https://github.com/Homebrew/homebrew-core/blob/218973165/Formula/g/git-delta.rb.

### lazygit 0.65.0 → 0.67.0

Read: releases 0.65.1–0.67.0, `user_config.go`, `app_config.go`, validation, `Config.md`,
`Custom_DiffRenderers.md`, keybindings and `schema/config.json` at both tags, `pkg/updates` at
0.67.0, PRs 6029, 6035, 6040, 6062, 6065, 6109, 6221, 6262, and catppuccin/lazygit.

| Version | Finding | Class | Lands |
| ------- | ------- | ----- | ----- |
| 0.66.0 | Migration moves `gui.authorColors` to `gui.theme.authorColors` and writes the file back (`os.WriteFile`): chezmoi drift, as with 0.64's `git.pagers`. 0.65 ignores the nested key. Catppuccin upstream made the same move. | breaking: PR 1 (decision 2) | dotfiles |
| 0.66.0 | The other migrations (`wrapLinesInStagingView`, `useHunkModeInStagingView`, `branchColors`, `branchColorPatterns`) touch keys we do not set. None in later releases. | nothing to do | — |
| 0.66.0 | Theme defaults are computed per background; our values still win. New `selectedLineFgColor` defaults to bold; `colorScheme`, `darkTheme`, `lightTheme` added. | nothing to do | — |
| 0.66.0 | Staging moves into the focused main view; the `staging` and `patchBuilding` custom-command contexts are gone (ours use `files`). | nothing to do | — |
| 0.66.0 | A focused diff keeps the renderer's output only if the renderer speaks OSC 1717. | adopt: delta 0.20+ first (decision 3) | the tool itself |
| 0.66.0 | `wrapLinesInDiffView` (default on) wraps the unfocused view too; 0.66.1 adds H/L scrolling when off. | nothing to do | — |
| 0.66.0 | A renderer command is a Go template. Neither the current nor the new command contains `{{`. | nothing to do | — |
| 0.66.0 | `commitGraphStyle` `auto` picks `detailed` only for Ghostty or kitty, so `classic` inside tmux. | adopt declined (decision 8) | — |
| 0.66.0–0.67.0 | New bindings (`<c-g>`, `n`/`N`, `G`, `b`); none on `g` or `V` in the files panel. | nothing to do | — |
| 0.66.1–0.66.3 | H/L scrolling, Go 1.26 to build, submodule fixes. Static binary. | nothing to do | — |
| 0.67.0 | The update check now works for Homebrew builds and runs daily; with `method: prompt` a menu opens at every start once a newer release exists. | breaking: `update.method: never` (decision 2) | dotfiles |
| 0.67.0 | `sidePanelWidth` deprecated (unused). Our comment on `shrinkSidePanelsToContent` says width; upstream says height at both tags. | nothing to do: fix the comment | dotfiles |
| 0.67.0 | Double-click toggles staging; `state.yml` re-read on each access (parallel aoe panes keep history); a tracked parent `.lazygit.yml` is ignored (none exists). | nothing to do | host config |
| 0.65.1 | Daemon mode no longer loads or migrates the config. | nothing to do | — |
| before range | Our `g` custom command shadows the files panel's built-in `g` (upstream reset options). | nothing to do | dotfiles |

Sources: https://github.com/jesseduffield/lazygit/releases (v0.65.1 to v0.67.0),
https://github.com/jesseduffield/lazygit/blob/v0.67.0/pkg/config/app_config.go#L344-L345,
https://github.com/jesseduffield/lazygit/pull/6035, https://github.com/jesseduffield/lazygit/pull/6262,
https://github.com/jesseduffield/lazygit/blob/v0.67.0/docs/Config.md,
https://github.com/catppuccin/lazygit/pull/65.

### tuicr 0.25.0 → 0.30.0

Read: releases 0.26.0–0.30.0, `CHANGELOG.md`, `docs/CONFIG.md`, `KEYBINDINGS.md`, `REVIEW_CLI.md`,
`CLI.md`, the skill directory and `src/config/mod.rs` diffed between the tags, `install.sh`, and
`Formula/t/tuicr.rb`. The new keys were run with the official 0.30.0 binary (sha256 checked) in a
scratch repository, and the captures went to the Inbox thread.

| Version | Finding | Class | Lands |
| ------- | ------- | ----- | ----- |
| 0.29.0 | `wrap` defaults to off (#924); long lines are cut at the panel edge. | breaking: `wrap = true` in PR 1 | dotfiles |
| skill | The unpinned skill, installed from main, already uses `review delete` (0.27) and the `author` field (0.26), which the 0.25 binary lacks. | breaking until the upgrade | host config, the tool itself |
| skill | The skill no longer writes `--type note`: it leaves `--type` out unless the config defines the type. Checked with 0.30: an untyped comment is stored as `none`; `note` is stored with a warning. | simplify: correct the spec | dotfiles |
| 0.29.0 | The skill gains a Rex wrapper (needs rex and jq); already live through the unpinned skill. | adopt (already live) | host config |
| 0.30.0 | `[export] code_context` adds the commented diff lines under each comment. | adopt | dotfiles |
| 0.26.0 | `[export] session_header` can drop the `## Session` line. | nothing to do: declined | — |
| 0.30.0 | `tuicr update` upgrades the formula named in the keg's receipt; the spec's reason (it would run the upstream tap) is stale. | nothing to do: correct the spec | dotfiles |
| install.sh | No checksum and no updater; a `~/.local/bin` binary never updates and the freeze never sees it (the work Mac's 0.26.0). | breaking for the freeze: move to the formula (decision 11) | host config, agentic-task |
| 0.29.0 | Release builds use fat LTO: a heavier Intel source build. | nothing to do | the tool itself |
| 0.26.0 | `q_quits` restores bare `q`; the hint stays the default. | nothing to do: declined | — |
| 0.29.0 | Quitting no longer deletes agent comments added since the last poll; `ZZ` stays open when saving fails. | nothing to do: a fix | the tool itself |
| 0.26.0 | CLI output carries `author`; the forge prefix uses the type's label (ours equal the ids). | nothing to do | — |
| 0.30.0 | `[forge] comment_type_format`, `[forge] pr_search`, `tuicr pr` without a target. | nothing to do: declined | — |
| 0.27.0 | `ignore_whitespace` accepts `"auto"`, chosen by file extension. | adopt | dotfiles |
| 0.26.0 | `compact_folders` joins single-child folder chains. | adopt | dotfiles |
| 0.27.0–0.30.0 | Generated files start collapsed; `word_diff` on; `include_untracked` (default as before); the Git selector always shows both rows; `Enter` in the commit selector selects one; `:clear` also clears marks; `/` is a regex; nested `.gitignore`; PR bases resolve to the merge base; `pr_comments_visibility`. | nothing to do | the tool itself |
| 0.26.0–0.30.0 | Other opt-in keys (`editor`, `mouse_scroll_lines`, `file_list_position`, `wrap_style`, `minimal_ui`, `clipboard`, `hunk_jump_align` and more) keep the old behaviour by default. | nothing to do | — |
| 0.26.0–0.30.0 | Every key we set keeps its meaning; no key was removed or renamed. | nothing to do | — |
| formula | Same dependencies, still no Intel bottle; libgit2-sys unchanged. | nothing to do | — |

Sources: https://github.com/agavra/tuicr/releases (v0.26.0 to v0.30.0),
https://github.com/agavra/tuicr/blob/v0.30.0/CHANGELOG.md,
https://github.com/agavra/tuicr/blob/v0.30.0/docs/CONFIG.md,
https://github.com/agavra/tuicr/pull/924,
https://github.com/agavra/tuicr/blob/v0.30.0/skills/tuicr/SKILL.md, https://tuicr.dev/install.sh.

### libgit2, llhttp, pcre2, libunistring

Read: homebrew-core history of the four formulae, llhttp releases 9.4.3–9.5.0 and its
`CMakeLists.txt`, the pcre2 ChangeLog and advisories, libunistring NEWS and the 1.5 tarball, and
brew's `upgrade.rb`, `formula_installer.rb` and `dependency.rb`. Library names checked with `otool`.
This closes the llhttp gap the August 2026 audit left.

| Version | Finding | Class | Lands |
| ------- | ------- | ----- | ----- |
| libgit2 1.9.7_1 (work Mac) | macOS HTTPS moves from SecureTransport to OpenSSL, trusting brew's CA bundle. Only cargo's git fetches use libgit2's network code. | nothing to do | host config |
| libgit2 1.9.7_2 (work Mac) | openssl@3 → openssl@4. | nothing to do | the tool itself |
| libgit2 1.9.7_3 | Revision bump only, to relink against llhttp 9.5; `libgit2.1.9.dylib` unchanged, so bat, eza, delta, tuicr and cargo need no rebuild. | nothing to do | the tool itself |
| llhttp 9.4.3, 9.4.4 | Empty transfer-encoding rejected; QUERY method standardized; faster header scanning. | nothing to do | — |
| llhttp 9.5.0 | The library is renamed `libllhttp.9.4.dylib` → `libllhttp.9.5.dylib`. Only libgit2 links it directly. | breaking | the tool itself |
| llhttp 9.5.0, Intel | A lone `brew upgrade llhttp` leaves libgit2 pointing at a deleted library: brew skips the source build of dependents and cleanup removes 9.4.3. delta, bat, eza, tuicr and cargo then fail. `brew upgrade libgit2` upgrades llhttp without cleanup, keeping 9.4.3; the tools still fail while libgit2 compiles. | breaking: decision 9, rollback in tasks.md | host config, agentic-task |
| llhttp 9.5.0 | Strict mode rejects HTTP/0.9 requests (libgit2 parses responses); SSE4.2 parser on x86-64. | nothing to do | — |
| llhttp, work Mac | Kegs 9.4.3 and 9.4.4 both ship `.9.4`; the opt link decides. | nothing to do: `brew cleanup` in the apply | host config |
| pcre2 10.48 | Library name unchanged (compatibility version rises); Unicode 17; advisories reachable only with a hand-typed `-P`. | nothing to do | — |
| pcre2 10.49 | GHSA-r9hj-j2rw-4q3m: out-of-bounds write with a growable JIT stack; ripgrep imports those APIs. Nothing here enables PCRE2. | nothing to do: a reason to take it | the tool itself |
| libunistring 1.5 | Unicode 18; library name unchanged. | nothing to do | — |
| all four, Intel | No bottles: four source builds; libgit2 also forces openssl@4 and pkgconf (next section). | nothing to do: cost | the tool itself |

Sources: https://github.com/nodejs/llhttp/blob/release/v9.5.0/CMakeLists.txt,
https://github.com/nodejs/llhttp/releases/tag/release/v9.5.0,
https://github.com/Homebrew/homebrew-core/commit/b2d66bdd12,
https://github.com/Homebrew/homebrew-core/commit/8baef6f39b,
https://github.com/Homebrew/brew/blob/4da0c36a02a02ae36a81e328713447ceb68b7539/Library/Homebrew/upgrade.rb#L295-L298,
https://github.com/PCRE2Project/pcre2/releases/tag/pcre2-10.49,
https://git.savannah.gnu.org/cgit/libunistring.git/plain/NEWS.

### openssl@4 4.0.3 → 4.1.1, pkgconf 3.0.10 → 3.0.11 (Intel Mac)

Read: OpenSSL `CHANGES.md` and `NEWS.md` at 4.1.1, `SHLIB_VERSION` at both tags, pkgconf NEWS at
3.0.11, the formula history, and the users of both on the Intel Mac (`brew uses`, `otool`).

| Version | Finding | Class | Lands |
| ------- | ------- | ----- | ----- |
| openssl 4.1.1 | 16 CVEs, worst Moderate: ECH, QUIC, DANE, CMS and others. Nothing here uses an ECH, QUIC or DANE client or runs a TLS server. | nothing to do | the tool itself |
| openssl 4.1.0 | Hostname checks no longer fall back to the certificate's subject CN. libgit2 matches names itself; python@3.15 is affected but installed only to build; wget, aoe and libevent move to openssl@4 in their own groups. | breaking, no exposure found | the tool itself |
| openssl 4.1.0 | New deprecations (libgit2 builds with warnings, not errors); TLS padding dropped; PSK and 0-RTT tightened; DTLS 1.3 and other additions. | nothing to do | the tool itself |
| openssl formula | `libssl.4` and `libcrypto.4` unchanged. The first `compatibility_version` forces the upgrade with libgit2 _3: one more Intel source build. | nothing to do | the tool itself |
| pkgconf 3.0.11 | Package paths are rejected inside `Requires` (GHSA-qcp5-98c5-hvh7); none of the 761 installed `.pc` files has one. | breaking (build only), not hit | the tool itself |
| pkgconf 3.0.11 | Memory growth from self-referencing variables capped; `libpkgconf.8` unchanged. | nothing to do | — |

Sources: https://github.com/openssl/openssl/blob/openssl-4.1.1/CHANGES.md,
https://github.com/pkgconf/pkgconf/blob/pkgconf-3.0.11/NEWS,
https://github.com/Homebrew/homebrew-core/commit/8d8da34fe3,
https://github.com/Homebrew/homebrew-core/pull/325623.

Looked for and not found, across the group: a removed or renamed option or key we use, a library
rename other than llhttp's, a new runtime dependency on macOS, a High or Critical CVE in the
dependencies, and any consumer in monolab, DATF code, agentic-task scripts or the knowledge vault.

## Risks / Trade-offs

- [Ten source builds on the Intel Mac, 5 GiB free today] → Free disk to 13 GiB before each
  build; a failed build stops the apply before the work Mac (rule R3.3).
- [delta, bat (`cat`), eza (`ls`), tuicr and cargo fail while libgit2 compiles, and stay broken if
  the build fails] → Run it in its own tab and use nothing that loads libgit2 meanwhile. If the build
  fails, point `/usr/local/opt/llhttp` back at the 9.4.3 keg (tasks.md 3.8).
- [The byte check fails] → Keep `lazygit.gitconfig` and the template, correct only the spec
  sentence, and ask in the thread.
- [Lavender author colour lost between PR 1 and each host's upgrade] → Accepted by the owner.
- [`git lg` prints past 8 lanes next to an indented root] → The apply stops and asks in the thread.
- [The work Mac runs macOS 14, where these formulae have no bottles] → Checked first with
  `sw_vers`; if so, stop and ask, because it would source-build too.
- [Homebrew moves past the snapshot before the apply] → Rule R3.1: review the new releases.
- [No brew rollback to the old versions] → Only llhttp keeps its old keg; the others go forward.

## Migration Plan

tasks.md is the plan.
