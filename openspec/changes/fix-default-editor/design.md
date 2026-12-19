# Design

## Context

See proposal.md for the problem. Facts the grill established (task `agentic-task-8qnu`, grill stage summary):

- zsh does not split `$EDITOR`; `sh` does. television 0.15.9 runs actions with `$SHELL -c`, which is zsh on these Macs.
- LightEdit (`webstorm -e`) ignores `--line` and has no project.
- `webstorm <dir> --line N <file>` opens `<dir>` as a project, then the file in the open project that contains it (read in the IntelliJ source, not run).
- Without `core.editor`, git uses `GIT_EDITOR`, `VISUAL`, `EDITOR`, then `vi`.
- The JetBrains Toolbox launcher is a bash script that runs `open -na <WebStorm.app binary> [-W] --args …`. `open` does not keep the caller's working directory, and the script wraps any argument that contains a space in literal double quotes.

The zshrc ends with the `# >>> agent shell >>>` block, which a test requires to be last. `PATH` is changed up to just before it (`~/.local/bin`, shims, OpenCode, Bun).

## Goals / Non-Goals

**Goals:** an `EDITOR` that exists on every Mac and over SSH; `rg-edit` opening the file at the line in the right WebStorm project; both covered by tests.

**Non-Goals:** the task's non-goals (VS Code removal or its `code` shim, an install-script check for `webstorm`, non-SSH remote detection, a hand-typed `$EDITOR file` in zsh). Also unchanged: the agent-of-empires sandbox passes `EDITOR` into containers that have no `webstorm` (they had no `code` either), and worktrunk's `mc` uses `${EDITOR:-vi}` under `sh`, which splits the value.

## Decisions

1. **Runtime check in the zshrc, in a marked block.** A `# >>> default editor >>>` / `# <<< default editor <<<` block replaces the two `export` lines and sits after the last `PATH` change, right before the agent shell block, so a `webstorm` added to `PATH` anywhere in the zshrc counts. Tests extract the block by its markers, like `tests/agent-shell.test.ts`, and run it in `zsh -f` with a stub `webstorm` on a controlled `PATH`. Alternative rejected: a chezmoi template check, which runs only at apply time and cannot see SSH or a later Toolbox install.
2. **SSH means `SSH_CONNECTION` is non-empty.** It is the variable the acceptance criteria name; `sshd` sets it for both interactive and command sessions. `SSH_TTY` and `SSH_CLIENT` are not checked.
3. **`vim` fallback.** Ships with macOS; a WebStorm window over SSH would open on the remote screen while the terminal waits.
4. **No `core.editor`.** One definition of the editor. Shells that never read the zshrc get `vi`.
5. **`rg-edit` command is inline POSIX sh.** `command -v webstorm` and `[ -z "$SSH_CONNECTION" ]`, so it is valid under `zsh -c` and `sh -c`. It builds `f="$PWD/<path>"` (rg prints paths relative to the directory tv runs in, and `open` loses that directory), finds the root with `git -C "$(dirname "$f")" rev-parse --show-toplevel 2>/dev/null`, and passes `--line N` before the file. Template placeholders stay single-quoted as today. The fallback condition is duplicated from the zshrc on purpose (grill decision); a comment in each place names the other.
6. **`webstorm` is not added to the channel's `requirements`.** tv would refuse the channel in exactly the fallback case.
7. **Full WebStorm for `rg-edit`, not LightEdit.** LightEdit drops `--line` and gives no navigation. The cost is one window per worktree and its first indexing.
8. **`zshconfig` is `alias zshconfig='${=EDITOR} ~/.zshrc'`.** Single quotes defer expansion to run time; `${=…}` splits words in zsh.
9. **Tests.** A new `tests/default-editor.test.ts`: both `EDITOR` branches (stub present/absent, `SSH_CONNECTION` set/unset), `VISUAL` equal to `EDITOR`, and `zshconfig` argv through a stub. A new `tests/rg-edit.test.ts`: parse the TOML with `Bun.TOML.parse`, substitute the `{split:\\::N}` placeholders for a sample line, run the command with `zsh -c` and `sh -c` against stub `webstorm`/`vim` that print their argv, in a temp git repo, a non-repo directory and a path with spaces. A rendered-gitconfig assertion for the missing `core.editor`. Git-editor checks unset `GIT_EDITOR`, which agent shells set to `true`.

## Assumptions (AFK)

- Only `SSH_CONNECTION` marks an SSH session (decision 2).
- The editor block goes after the last `PATH` change, not where the exports are today (decision 1).
- File names containing a single quote or a colon are out of scope for `rg-edit`, as they already are.
- Change name `fix-default-editor` was derived from the task, not given.
- Main specs under `openspec/specs/` keep `code --wait` until archive syncs the deltas, so task 5.1 greps outside `openspec/`.
- This branch is behind `main` (#275 touched the zshrc, the `zsh-config` spec, README and manual); the implement stage merges `origin/main` first.

## Deviations (implement)

- Task 5.1 grep narrowed from "outside `openspec/changes/`" to "outside `openspec/`". Reason: the main specs (`git-config`, `television-rg-edit-channel`) still say `code --wait` until archive syncs the deltas, and `openspec/explorations/git-config-dotfile.md` is historical.

## Risks / Trade-offs

- [The Toolbox launcher wraps arguments with spaces in literal quotes, so WebStorm may receive `"…/my dir/a file.ts"` with the quotes] → the automated test proves the command passes one argument; a hand check on the real launcher decides. If it fails, report it as a deviation in the PR; do not work around the vendor script here.
- [`webstorm <dir> --line N <file>` behavior read in source, never run] → hand check, including a worktree that was not open while another project was.
- [Possible prompt about which window to use, and indexing of a new worktree window] → accepted by the grill.
- [The fallback condition lives in two places] → cross-referencing comments and one test per place.
- [Work Mac may lack `webstorm`] → the fallback covers it; a person confirms the `EDITOR` command exists there.

## Migration Plan

Merge, then `chezmoi update` on each Mac (the personal Mac's source is stale; applying from it would undo the nvm fix and the local stopgap). Rollback: revert the PR and `chezmoi update`.
