# Design

## Context

See proposal.md for motivation. State read on 2026-12-07, nothing upgraded:

|         | Intel personal Mac (reference host) | Work Mac (arm64, macOS 27.2.1) | Candidate |
| ------- | ----------------------------------- | ------------------------------ | --------- |
| ripgrep | 15.2.0, pinned                      | 15.2.0, pinned                 | 16.0.0    |
| fd      | 10.5.0, pinned                      | 10.5.0, pinned                 | 10.5.2    |
| bat     | 0.26.1, pinned                      | 0.26.1, pinned                 | 0.27.0    |
| glow    | 3.0.0, pinned                       | 3.0.0, pinned                  | 3.1.0     |

- brew offers exactly the snapshot targets on both hosts, and nothing upstream is newer.
- No candidate has an x86_64 macOS bottle, so the Intel Mac builds all four. ripgrep 15.2.0 had a
  `sonoma` bottle; 16.0.0 does not. The work Mac pours bottles.
- Toolchain on the Intel Mac: rust 1.99.1 (ripgrep needs 1.96, fd 1.90, bat 1.88; brew offers
  1.100.1) and go 1.27.4 (glow's `go.mod` asks for 1.27.4). pkgconf, pcre2 10.49 and oniguruma
  6.9.10 are installed and current. `/System/Volumes/Data` has 20 GiB free.
- The ripgrep formula declares `asciidoctor` as a build dependency, as it did for 15.2.0. It is
  not installed on the Intel Mac, and neither are ruby, libyaml and libtool, which it needs. The
  formula's install step does not use it (the man page comes from `rg --generate man`), and
  ripgrep's source mentions asciidoctor only in its changelog. The work Mac has ruby 4.0.10.
- bat: both hosts have `~/.config/bat/themes/Catppuccin Mocha.tmTheme` and a cache built by
  0.26.1. The work Mac also has `tokyonight_night.tmTheme`, which is not in dotfiles.
  `bat --no-custom-assets --list-themes` (0.26.1) and `delta --list-syntax-themes` (0.23.0) both
  list Catppuccin Mocha.
- glow: `glow.yml` sets `pager: true`. tmux runs with `allow-passthrough on`.
- The reports behind the dossier are in `evidence/`. No candidate binary was run; every claim
  about one comes from its source at the tag. Checks that need the binary run in the apply.

## Goals / Non-Goals

Goals:

- Both Macs on ripgrep 16.0.0, fd 10.5.2, bat 0.27.0 and glow 3.1.0, pinned, with no drift warning.
- The fzf preview keeps its line numbers.
- dotfiles downloads no bat theme, so a bat minor upgrade cannot break bat through its cache.

Non-Goals:

- rust, go and cmake stay as they are (rule R1).
- Deciding between glow and mdfried (group 12, decision 5).
- The two `BAT_THEME` requirements (`bat-theme` and `zsh-aliases`) stay duplicated.

## Decisions

Answers from the Inbox thread "Brew 2026-12 · Search and view", 2026-12-07.

1. **The fzf preview uses `bat -n`.** bat 0.27 returns no style components when stdout is not a
   terminal and `--decorations` is `auto` (sharkdp/bat#4151), so `--style=numbers` prints no
   numbers in a preview. `-n` given on the command line is still honoured. On 0.26.1 both forms
   print the same bytes (checked), so the edit is safe before and after the upgrade. television's
   rg-edit preview already uses `-n`. Between the upgrade and the merge the fzf preview has no line
   numbers. Alternative: `--decorations=always`, which keeps `--style` but states more than we
   need.
2. **bat's cache is rebuilt in the same command as the upgrade.** A cache is valid only for the
   same major and minor (`is_compatible_with`, `src/assets/assets_metadata.rs`); with a 0.26 cache
   every `bat` call of 0.27 fails with "not compatible with this version of bat", previews
   included. 0.27 builds a cache by itself only when none exists (#4038), not when one is stale.
3. **The downloaded Catppuccin Mocha theme is removed** (owner). bat has had it built in since
   0.25 and delta 0.23 too. Out go the install-script step, the bat download and
   `bat cache --build` in `update-extra`, and the manual instructions for non-macOS hosts. After
   the merge the Intel Mac deletes the file and runs `bat cache --clear`: with no custom file bat
   keeps no cache. The work Mac deletes only the Catppuccin file and rebuilds, because
   `tokyonight_night.tmTheme` stays. The built-in copy can be older than `catppuccin/bat` main;
   accepted.
4. **The Intel Mac builds ripgrep's four missing build dependencies and removes them afterwards**
   (owner). The dry-run may list ripgrep, asciidoctor, ruby, libyaml and libtool, and nothing else.
   Afterwards `brew uninstall asciidoctor`, then `brew autoremove --dry-run`, removing only ruby,
   libyaml and libtool if listed. Alternatives rejected: leaving ripgrep at 15.2.0 on both hosts,
   and waiting for homebrew-core to drop the unused dependency.
5. **glow against mdfried is decided in the group 12 review** (owner). The facts are noted on
   agentic-task-3x6d.26: glow 3.1 shows images in its TUI and in direct output, not through a
   pager, and does not draw mermaid; mdview opens graphics-rich documents with mdfried today.
6. **glow's new links are accepted** (owner). 3.1 turns on inline OSC 8 links whenever
   `TERM_PROGRAM` names a known terminal (ghostty, iTerm.app, WezTerm, vscode and others), also when
   stdout is a pipe or a preview, and then prints the link text without the URL. Inside tmux and
   Rex `TERM_PROGRAM` is not on the list: there glow still emits OSC 8 links and keeps the URL
   after the link text (seen with 3.1.0 under `TERM_PROGRAM=rex` and with it empty). fzf supports OSC 8 in its
   preview. television is unverified: if its preview draws the links badly, only that preview gets
   an empty `TERM_PROGRAM` (glow has no option for this), with a `television-markdown-channel`
   spec delta added then.
7. **glow's images need no config.** Direct output shows images only without a pager, and ours is
   on, so `glow <file>` and `mdview` do not change. The TUI asks the terminal whether it supports
   Kitty graphics; tmux does not answer, so images appear only in Ghostty outside tmux. Remote
   images stay off (the default). Big headings exist only in Kitty.
8. **Order per host: fd, glow, bat, ripgrep.** The smallest builds go first and the one with new
   dependencies last, so a ruby build failure stops the Intel Mac with three packages done.
9. **Not adopted:** `bat --sanitize=auto` in the `cat` alias (owner: a log with ANSI colours would
   show U+FFFD instead of colours); `rg -G`, `RIPGREP_THREADS`, `rg --in`, `rg --max-bytes`,
   `bat --wrap=word`, `BAT_WIDTH`, `bat --fallback-syntax`, glow's `loadRemoteImages`.

## Changelog dossier

Classes: adopt, simplify, remove a workaround, breaking, nothing to do. Findings with sources are in
`evidence/<package>.md`.

### ripgrep 15.2.0 → 16.0.0 (one release, 118 commits)

| Finding                                                                                         | Class                         | Lands in  |
| ----------------------------------------------------------------------------------------------- | ----------------------------- | --------- |
| No x86_64 macOS bottle; the build needs asciidoctor, ruby, libyaml, libtool                     | breaking, build (decision 4)  | Intel Mac |
| Excludes of a linked worktree are respected without git                                         | adopt (arrives)               | the tool  |
| gitignore fixes: trailing spaces, a lone `!`, invalid UTF-8 lines, `-g '!DIR/'` from inside DIR | nothing to do                 | —         |
| `[...]` in a glob no longer matches `/`; Scheme split from the Lisp type                        | nothing to do: unused here    | —         |
| Control codes removed from printed paths                                                        | nothing to do                 | —         |
| Dotfiles ending in a dot count as hidden; compressed files detected by magic number (`-z` only) | nothing to do                 | —         |
| `-G`, `--in`, `--in0`, `--max-bytes`, `RIPGREP_THREADS`, POSIX classes in globs, Zed links      | candidates, not adopted (9)   | —         |
| MSRV 1.96                                                                                       | nothing to do: rust is 1.99.1 | —         |

Our use: the `rgi`, `rgf` and `rgl` aliases and `rg --line-number --no-heading --color=never` in
television's rg-edit channel. No flag or output format they rely on changed.

### fd 10.5.0 → 10.5.2 (10.5.1, 10.5.2)

| Finding                                                                                  | Class            | Lands in  |
| ---------------------------------------------------------------------------------------- | ---------------- | --------- |
| Bug fixes only: zsh completion syntax, `--ignore`/`--no-hidden` after `-u`, `--and` case | nothing to do    | —         |
| jemalloc is the default allocator again                                                  | nothing to do    | —         |
| `--format` writes raw bytes to a pipe; unused here                                       | nothing to do    | —         |
| No x86_64 bottle                                                                         | breaking (build) | Intel Mac |

Our use: `fd --type f|d --strip-cwd-prefix --hidden --follow --exclude .git` for fzf and
`fd -e md -e markdown --type f` in television. Unchanged.

### bat 0.26.1 → 0.27.0 (one release)

| Finding                                                                                              | Class                             | Lands in              |
| ---------------------------------------------------------------------------------------------------- | --------------------------------- | --------------------- |
| `--style` ignored when stdout is not a terminal (#4151)                                              | breaking (decision 1)             | dotfiles              |
| A 0.26 cache is rejected; auto-build only when no cache exists (#4038)                               | breaking (decision 2)             | host config           |
| Catppuccin Mocha is built in (since 0.25, before this range)                                         | simplify (decision 3)             | dotfiles, host config |
| libgit2 replaced by gitoxide (#3703); the formula drops libgit2                                      | nothing to do: four others use it | —                     |
| Repository git filters ran when viewing a file; fixed before release (#4127), 0.26.1 never did       | nothing to do                     | —                     |
| Control characters in file names sanitized; `$LESSOPEN` file names quoted                            | adopt (arrives)                   | the tool              |
| Built-in pager keys fixed; new syntaxes and mappings (Ghostty, justfile, Caddyfile, ignore files)    | adopt (arrives)                   | the tool              |
| A missing pager is now an error instead of a silent fallback                                         | nothing to do: `less` is present  | —                     |
| "Visual Studio Dark+" theme removed; unused                                                          | nothing to do                     | —                     |
| `--sanitize`, `--wrap=word`, `BAT_WIDTH`, `-b`, `--unbuffered`, `--quiet-empty`, `--fallback-syntax` | candidates, not adopted (9)       | —                     |
| No x86_64 bottle; MSRV 1.88                                                                          | breaking (build)                  | Intel Mac             |

### glow 3.0.0 → 3.1.0 (one release, with glamour 2.1.0)

| Finding                                                                               | Class                           | Lands in     |
| ------------------------------------------------------------------------------------- | ------------------------------- | ------------ |
| Inline OSC 8 links chosen from `TERM_PROGRAM`, also for pipes and previews            | breaking, accepted (decision 6) | apply check  |
| Images in the TUI (terminal query) and in direct output without a pager               | adopt (arrives, decision 7)     | the tool     |
| Images as a possible replacement for mdfried                                          | candidate (decision 5)          | agentic-task |
| Remote images off unless `loadRemoteImages: true`                                     | nothing to do                   | —            |
| Big headings through Kitty's text sizing; probes `/dev/tty` when stdout is a terminal | nothing to do: not Ghostty      | —            |
| No x86_64 bottle; needs go 1.27.4                                                     | breaking (build)                | Intel Mac    |

## Risks / Trade-offs

- [ruby fails to build on the Intel Mac] → ripgrep goes last; on failure stop before the work Mac
  and report in the thread (rule R4).
- [The ripgrep dry-run lists more than the five expected formulae] → pin again, stop and ask.
- [bat broken between its upgrade and the cache rebuild] → both run in one command.
- [television draws OSC 8 links badly] → empty `TERM_PROGRAM` in that preview only (decision 6).
- [The built-in Catppuccin theme differs from the downloaded one] → compared by eye on one file
  before the downloaded copy is deleted.
- [No line numbers in the fzf preview until the PR merges] → accepted; the PR follows the upgrade.

## Migration Plan

Apply order per host: fd, glow, bat, ripgrep; Intel first, then the work Mac (rule R4). The dotfiles
PR merges after both hosts upgrade; the downloaded theme and the cache are removed after the merge,
so the install script, which still downloads the theme until then, never restores them. There is no
rollback through brew, which installs only the current version (rule R8): a failed upgrade stops the
apply and is reported in the thread.
