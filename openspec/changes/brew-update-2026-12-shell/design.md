# Design

## Context

See proposal.md for motivation. State read on 2026-12-07, nothing upgraded:

|          | Intel personal Mac (reference host) | Work Mac (arm64, macOS 27.2.1) | Candidate                          |
| -------- | ----------------------------------- | ------------------------------ | ---------------------------------- |
| starship | 1.26.0, pinned                      | 1.26.0, pinned                 | 1.28.0                             |
| zoxide   | 0.10.0, pinned                      | 0.10.0, pinned                 | 0.11.0                             |
| atuin    | 18.22.0, pinned                     | 18.22.0, pinned                | 18.26.0                            |
| fzf      | 0.74.4, pinned                      | 0.74.4, pinned                 | 0.75.0                             |
| direnv   | 2.37.1, pinned                      | 2.37.1, pinned                 | removed                            |
| bash     | 5.3.15, a dependency of direnv only | 5.3.20                         | removed where only direnv needs it |

- The snapshot named starship 1.27.0; brew offers 1.28.0 (released 2026-12-06), so the range read
  runs to 1.28.0 (rule R8). Nothing upstream is newer than any candidate.
- On the Intel Mac none of the candidates has an x86_64 bottle: starship, zoxide, atuin and fzf
  build from source. Build dependencies: rust (1.99.1 installed, brew offers 1.100.1; starship,
  zoxide and atuin need 1.95), cmake (4.4.4, brew offers 4.5.1), protobuf (36.1, brew offers
  36.2), pkgconf and go (current). `/System/Volumes/Data` has 24 GiB free.
- The work Mac pours bottles (arm64 Sequoia or newer) and already has bash 5.3.20.
- direnv: no host has `~/.local/share/direnv`, so no `.envrc` was ever allowed; there is no
  `direnv.toml`. Both builds hard-code the brew bash (`bash_path` is the `opt/bash` path), so the
  work Mac's `/bin/bash` 3.2 ahead of brew's never reached direnv.
- zoxide: both hosts keep `db.zo` in `~/Library/Application Support/zoxide`, with 197 entries on
  the Intel Mac and 570 on the work Mac (`zoxide query -l --all`). Neither sets `_ZO_DATA_DIR` or
  `XDG_DATA_HOME`.
- One `brew outdated` during the research auto-updated homebrew-core on the Intel Mac. Nothing was
  installed.
- The reports behind the dossier are in `evidence/`. No candidate binary was run; every claim
  about one comes from its source at the tag. Checks that need the binary run in the apply.

## Goals / Non-Goals

Goals:

- Both Macs on starship 1.28.0, zoxide 0.11.0, atuin 18.26.0 and fzf 0.75.0, pinned, with no drift
  warning.
- direnv gone from dotfiles and from both Macs.
- No managed file describes a feature the installed tools no longer have (Atuin AI), and no managed
  file restates a default.

Non-Goals:

- rust, cmake, protobuf and go stay as they are (rule R1), unless a build needs a newer one.
- Atuin threads, its MCP server and its Claude Code hook; fzf in a tmux popup (Beads, decision 11).

## Decisions

Answers from the Inbox thread "Brew 2026-12 · Shell", 2026-12-07.

1. **starship goes to 1.28.0, first in the apply.** GHSA-r2hw-7cvg-2mf3 (high, published
   2026-12-06): the `rust` module joins the toolchain channel from a repository's
   `rust-toolchain[.toml]` into a path and runs `<path>/bin/rustc --version`, so an absolute or
   `..` channel runs a program from the cloned repository when the prompt renders. Every version
   from 1.10.0 to 1.27.0 has it, and our config keeps `rust` on. On macOS there is no
   `/proc/self/cwd`, so the attacker needs to know the clone's absolute path, or its path relative
   to `~/.rustup/toolchains` (which does not exist on the Intel Mac). 1.28.0 drops any channel that
   is not a valid toolchain name (`is_valid_toolchain_name`, `src/modules/rust.rs`). It also fixes
   GHSA-pm3v-fg6w-qmc6 and GHSA-xx2g-fvcw-25r5; 1.27.0 fixed GHSA-x486-6jjc-phfp and
   GHSA-679r-jwc5-r5m3. No interim change (owner, after the review): the group 6 apply is next in
   line; until then, no `cd` into clones of unknown origin.
2. **direnv is removed** from `BREW_PACKAGES`, `BREW_VERSIONS`, `dot_zshrc.tmpl`, the README and
   the specs, and uninstalled on both hosts after the merge. bash goes with it on a host where
   `brew autoremove` lists it. A Beads task evaluates direnv again and, if it comes back, configures
   it (decision 11). The facts that task needs: never land 2.38.1 (its zsh hook skipped
   `.envrc` loading for a `cd` run inside a function, such as Ghostty's new-tab `cd`; 2.38.2 fixed
   it, direnv/direnv#1633, #1634); `DIRENV_LOG_FORMAT=` quiets it without a toml from 2.38;
   2.38.1 reads 1Password Environments `.env` pipes.
3. **Atuin AI is removed from dotfiles.** atuin 18.25 removed Atuin AI (#4764), 18.24.5 stopped
   loading `TERMINAL.md` (#4646), and 18.26 ignores `[ai]` without a warning; nothing in 18.26
   reads `TERMINAL.md` or `permissions.ai.toml`. The `[ai]` block, both files, the `?`-widget
   comments in `dot_zshrc.tmpl`, the manual rows and the specs go. `.chezmoiremove` deletes the live
   copies. `~/.local/share/atuin/ai_sessions.db*` holds the 19 conversations of the removed `?`
   agent; nothing in 18.26 reads it (the threads import reads each agent's own store), so it is
   deleted by hand on both hosts.
4. **The atuin daemon runs under launchd.** With `daemon.autostart = true`, atuin 18.24.2 or newer
   installs `~/Library/LaunchAgents/sh.atuin.daemon.plist` and an "atuin" Login Item on its first
   command (#4517); macOS shows a notice once. The agent runs the stable `bin/atuin` link, so later
   upgrades keep it. Accepted. Ctrl+R keeps the default `fuzzy` mode (SQLite); the spec and the
   manual stop claiming an in-memory index. `daemon-fuzzy` is not adopted. To remove the agent:
   `launchctl bootout gui/$(id -u)/sh.atuin.daemon` and delete the plist; `atuin daemon stop` is
   not enough. No history database change in the range.
5. **Ctrl+T stays with television; nothing is pinned.** atuin binds Ctrl+T to its thread picker
   only while `threads.enabled` is true (`bind_ai_resume` applies then). After the upgrade, the
   what's-new popup suggests `atuin resume`, and `atuin resume` offers to turn threads on, which
   writes the managed `config.toml`; the apply declines it. The threads task decides the key: atuin
   always defines the `atuin-ai-resume` widget, so `bind_ai_resume = false` plus a `bindkey` moves
   it.
6. **zoxide migrates without a window.** 0.11.0 moves the database to
   `~/.local/share/zoxide/db.txt` (plain text), converts `db.zo` on its first call, deletes it and
   prints one line on stderr; 0.10 cannot read the new file. zoxide takes no lock, so two first
   calls at once could leave an empty database (read from the source, not observed). Each host
   copies `db.zo` to `~/zoxide-pre-0.11-<date>.zo`, runs `zoxide query -l --all` in the same
   command as the upgrade, and compares the count with the one recorded before. On a mismatch:
   delete `db.txt`, copy the backup back to `~/Library/Application Support/zoxide/db.zo` and run
   the query again. The backups are deleted when the change is archived. The new location is the
   0.11 default; `_ZO_DATA_DIR` stays unset. `--all` keeps directories missing for more than 3
   months in the count.
7. **starship.toml stops restating defaults and drops what never renders.** Removed: `[character]`
   (three symbols), `cmd_duration.min_time` and `show_milliseconds`, `directory.home_symbol`,
   `truncate_to_repo` and `truncation_length`, `git_status.untracked` and `conflicted`,
   `nodejs.symbol`, the `[hg_branch]`, `[fossil_branch]` and `[pijul_channel]` sections (off by
   default), `[os.symbols]` (45 entries; `os` is off), `[memory_usage]` (off), and the `symbol`
   keys of `conda`, `guix_shell` and `nix_shell`. They were made explicit in March "to prevent
   surprises if Starship changes defaults"; none changed in 1.26 → 1.28, and the owner rule now
   says we do not maintain defaults. The preset copy is not resynced: 15 glyphs and about 55 keys
   differ from the 1.28 preset, and resyncing would bring back entries that never render.
8. **Small debt fixed here:** television's `"zoxide" = ["z"]` trigger (`--cmd cd` defines no `z`);
   `FZF_CTRL_T_OPTS`, whose only content repeats the `FZF_DEFAULT_OPTS` preview that Ctrl+T already
   reads; `right:` in `--preview-window` (fzf's default position; `60%` stays); the stale
   `~/.fzf.zsh` and `~/.fzf.bash` (install-script files from 2025 that nothing sources), deleted by
   hand where present. `--disable-up-arrow` stays: hidden in 18.26 but honoured, and moving to
   `bind_up_arrow = false` touches three specs for no change in behaviour.
9. **Intel builds follow rule R1.** Each package's `brew upgrade --dry-run` may list only that
   package. If it lists rust, cmake, protobuf, pkgconf or go, pin the package again, stop and ask
   in the thread. bash is not upgraded on the Intel Mac: it leaves with direnv.
10. **Between the upgrade and the merge, `chezmoi apply` is safe.** 18.26 ignores `[ai]`, 1.28
    accepts every key of our `starship.toml`, and zoxide and fzf read no managed file that
    changes. On the work Mac, apply only this group's files (Beads memory
    work-mac-chezmoi-local-drift).
11. **To evaluate later (Beads, each needs a grill):** atuin threads (agentic-task-q3r7),
    atuin's MCP server for Claude Code (agentic-task-tpy8), atuin's Claude Code hook
    (agentic-task-k68j), fzf in a tmux popup (agentic-task-ahec), direnv
    (agentic-task-xa5z).
12. **Not adopted:** `search_mode = "daemon-fuzzy"`; `bind_up_arrow`; the `~/.atuin` layout;
    `STARSHIP_NUM_THREADS` (set it only if `git_status` gets slower in big repos after gix lifted
    its thread cap); `git_branch.ignore_remotes`; fzf's `change-info-command` in the cask pickers.

## Changelog dossier

Classes: adopt, simplify, remove a workaround, breaking, nothing to do. Full findings, with sources,
in `evidence/<package>.md`.

### starship 1.26.0 → 1.28.0 (1.27.0, 1.28.0)

| Finding                                                                                                 | Class                                | Lands in               |
| ------------------------------------------------------------------------------------------------------- | ------------------------------------ | ---------------------- |
| GHSA-r2hw (high), GHSA-pm3v, GHSA-xx2g fixed in 1.28.0; GHSA-x486, GHSA-679r in 1.27.0                  | adopt (decision 1)                   | the tool               |
| No Intel or arm64 Sonoma bottle from 1.27.0                                                             | breaking (build)                     | Intel Mac (decision 9) |
| 14 values equal to defaults; ~55 entries that never render                                              | simplify (decision 7)                | dotfiles               |
| Ahead/behind counted in-process instead of `git for-each-ref`; same output by the source                | nothing to do (checked in the apply) | —                      |
| git status scan no longer capped at 3 threads                                                           | nothing to do (decision 12)          | —                      |
| jj modules, `starship statusline` `effort` variable, zsh init, SSH hostname, symlink and escaping fixes | nothing to do                        | —                      |

### zoxide 0.10.0 → 0.11.0

| Finding                                                                            | Class                 | Lands in    |
| ---------------------------------------------------------------------------------- | --------------------- | ----------- |
| Database moves to `~/.local/share/zoxide/db.txt`; one-way conversion; no lock      | breaking (decision 6) | host config |
| `__zoxide_doctor` unchanged, with its `[[ $- == *i* ]]` guard                      | nothing to do         | —           |
| zsh init: completion registration no longer leaves status 1 without `compinit`     | nothing to do         | —           |
| `cdi` no longer panics on a closed pipe; excluded directories drop their old entry | nothing to do         | —           |
| television's `z` trigger was dead before this range                                | simplify (decision 8) | dotfiles    |
| No x86_64 bottle (0.10.0 had a `sonoma` one)                                       | breaking (build)      | Intel Mac   |

### atuin 18.22.0 → 18.26.0 (18.23.0 to 18.26.0, 3 betas, 18.24.7 without a release)

| Finding                                                                                | Class                                         | Lands in                    |
| -------------------------------------------------------------------------------------- | --------------------------------------------- | --------------------------- |
| Atuin AI removed (18.25, #4764); `TERMINAL.md` unread (18.24.5, #4646); `[ai]` ignored | remove a workaround (decision 3)              | dotfiles                    |
| launchd agent and Login Item with `autostart` (18.24.2, #4517)                         | breaking (decision 4)                         | host config, dotfiles specs |
| Ctrl+T bound to `atuin resume` when threads are on; the popup offers to turn them on   | breaking, latent (decision 5)                 | apply                       |
| Ctrl+R never used the daemon index (`fuzzy` is the default)                            | nothing to do (spec fix, decision 4)          | dotfiles                    |
| History end no longer starts the daemon; a record is kept locally when it cannot       | nothing to do                                 | —                           |
| Data under `~/.atuin` for new installs; the legacy paths still win here                | nothing to do                                 | —                           |
| `--disable-up-arrow` hidden, still honoured                                            | nothing to do (decision 8)                    | —                           |
| `atuin setup` rewrites `~/.zshrc` and `config.toml`                                    | nothing to do: never run it on a managed host | —                           |
| Workspace filter on by default; Ctrl+R still starts in global                          | nothing to do                                 | —                           |
| Secrets filter drops more commands from history                                        | nothing to do                                 | —                           |
| Threads, `atuin mcp`, `atuin hook`                                                     | candidates (decision 11)                      | agentic-task                |
| No x86_64 bottle; build adds a C++ (Luau) step; needs rust, protobuf, pkgconf          | breaking (build)                              | Intel Mac                   |

### fzf 0.74.4 → 0.75.0 (0.74.5, 0.75.0)

| Finding                                                                                  | Class                   | Lands in              |
| ---------------------------------------------------------------------------------------- | ----------------------- | --------------------- |
| GHSA-7rj6-7pqx-v7rm: zsh `**` completion temp file moved to a private directory          | adopt                   | the tool              |
| GHSA-w6x2-f5m4-xw82: `fzf-tmux` no longer evaluates `-l`/`-u` values; unused here        | nothing to do           | —                     |
| `change-nth`/`transform-nth` handle `\|` and empty values differently; unused here       | nothing to do           | —                     |
| Option and color names unchanged; key-bindings script identical; tv and atuin unaffected | nothing to do           | —                     |
| `right:` default; duplicate Ctrl+T preview; stale `~/.fzf.*`                             | simplify (decision 8)   | dotfiles, host config |
| `--popup` for Ctrl+T and Alt+C                                                           | candidate (decision 11) | agentic-task          |

### direnv 2.37.1 → 2.38.2 and bash 5.3.15 → 5.3.20

| Finding                                                                                                                                  | Class                          | Lands in             |
| ---------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------ | -------------------- |
| Never used on either host                                                                                                                | simplify: removed (decision 2) | dotfiles, both hosts |
| 2.38.1 zsh hook skipped loads from `cd` inside a function; fixed in 2.38.2                                                               | breaking (moot)                | direnv task          |
| Hook skips non-interactive shells; Ctrl-C interrupts a slow load; `strict_env` stops on failed substitutions                             | nothing to do                  | direnv task          |
| bash 016: here-docs over 512 bytes hang on macOS; 017, 018, 020 patch bundled readline (brew links its own); 019 `$VAR` before non-ASCII | nothing to do                  | —                    |

## Risks / Trade-offs

- [zoxide conversion race] → backup, first call in the same command as the upgrade, count check,
  restore path (decision 6).
- [Intel source builds pull a toolchain upgrade] → dry-run first; stop on rust, cmake, protobuf,
  pkgconf or go (decision 9).
- [Ctrl+T lost to atuin] → decline the threads offer; `chezmoi apply` reverts `config.toml`
  anyway (decision 5).
- [starship ahead/behind computed differently] → compared by eye in a branch with an upstream
  after the upgrade.
- [starship exposure until the apply] → the apply is next in line; meanwhile, do not `cd` into
  repositories of unknown origin.

## Migration Plan

Apply order per host: starship, zoxide, fzf, atuin; Intel first, then the work Mac (rule R4). The
dotfiles PR merges after both hosts upgrade; direnv is uninstalled after the merge, so the install
script, which still declares it until then, never reinstalls it. There is no rollback
through brew, which installs only the current version (rule R8): a failed upgrade stops the apply
and is reported in the thread. zoxide's data is covered by its backup (decision 6).
