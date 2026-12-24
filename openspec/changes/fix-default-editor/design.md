# Design

## Context

See proposal.md for the problem. Facts the grill established (task `agentic-task-8qnu`, grill stage summary):

- zsh does not split `$EDITOR`; `sh` does. television 0.15.9 runs actions with `$SHELL -c`, which is zsh on these Macs.
- LightEdit (`webstorm -e`) ignores `--line` and has no project.
- LightEdit does not work as a waiting editor (hand check, WebStorm 2026.3.0.1): `--wait` did not return when the file was closed, with WebStorm closed or open, through the Toolbox launcher or the app binary. The IDE log shows the wait registered and the LightEdit project disposed 8 s later, while git kept waiting until it was interrupted.
- `webstorm <dir> --line N <file>` opens `<dir>` as a project, then the file in the open project that contains it (read in the IntelliJ source; run in task 6.3).
- Without `core.editor`, git uses `GIT_EDITOR`, `VISUAL`, `EDITOR`, then `vi`.
- The JetBrains Toolbox launcher is a bash script that runs `open -na <WebStorm.app binary> [-W] --args …`. `open` does not keep the caller's working directory, and the script wraps any argument that contains a space in literal double quotes.

The zshrc ends with the `# >>> agent shell >>>` block, which a test requires to be last. `PATH` is changed up to just before it (`~/.local/bin`, shims, OpenCode, Bun).

## Goals / Non-Goals

**Goals:** an `EDITOR` that exists on every Mac and over SSH; `rg-edit` opening the file at the line in the right WebStorm project; both covered by tests.

**Non-Goals:** the task's non-goals (VS Code removal or its `code` shim, an install-script check for `webstorm`, non-SSH remote detection, a hand-typed `$EDITOR file` in zsh). Also unchanged: the agent-of-empires sandbox passes `EDITOR`, now `vim`, into its containers (this change does not check whether the image has it), and worktrunk's `mc` uses `${EDITOR:-vi}` under `sh`, which splits the value.

## Decisions

1. **`vim` everywhere, not WebStorm LightEdit.** LightEdit never releases the caller (see Context), so `git commit` hangs until WebStorm quits. `vim` ships with macOS, works the same over SSH and needs no app. Alternatives rejected: VS Code, which needs its `code` shim on `PATH` and a fallback over SSH; a helper script around the WebStorm binary, which does not fix the missing release.
2. **Two plain exports where the old ones were.** With one value there is no condition, so no marked block and no ordering against `PATH`.
3. **SSH means `SSH_CONNECTION` is non-empty, in `rg-edit` only.** `sshd` sets it for both interactive and command sessions. `SSH_TTY` and `SSH_CLIENT` are not checked.
4. **No `core.editor`.** One definition of the editor. Shells that never read the zshrc get `vi`.
5. **`rg-edit` command is inline POSIX sh.** `command -v webstorm` and `[ -z "$SSH_CONNECTION" ]`, so it is valid under `zsh -c` and `sh -c`. It builds `f="$(pwd -P)/<path>"` (rg prints paths relative to the directory tv runs in, and `open` loses that directory; physical because git prints the physical root), finds the root with `git -C "$(dirname "$f")" rev-parse --show-toplevel 2>/dev/null`, and passes `--line N` before the file. `GIT_DIR` and `GIT_WORK_TREE` are unset for the root lookup only. Template placeholders stay single-quoted and escape single quotes with `replace`. A line number with a non-digit is rejected. This is the only place that checks for WebStorm and SSH.
6. **`webstorm` is not added to the channel's `requirements`.** tv would refuse the channel in exactly the fallback case.
7. **Full WebStorm for `rg-edit`, not LightEdit.** LightEdit drops `--line` and gives no navigation. The cost is one window per worktree and its first indexing.
8. **`zshconfig` is `alias zshconfig='${=EDITOR} ~/.zshrc'`.** Single quotes defer expansion to run time; `${=…}` splits words in zsh.
9. **Tests.** A new `tests/default-editor.test.ts`: the rendered zshrc's `EDITOR` and `VISUAL`, and `zshconfig` argv through a stub. A new `tests/rg-edit.test.ts`: parse the TOML with `Bun.TOML.parse`, substitute the `{split:\\::N}` placeholders for a sample line, run the command with `zsh -c` and `sh -c` against stub `webstorm`/`vim` that print their argv, in a temp git repo, a non-repo directory and a path with spaces. Also: file names with a quote or a colon, inherited `GIT_DIR`/`GIT_WORK_TREE`, and the source command with real `rg`. A rendered-gitconfig assertion for the missing `core.editor`. Git-editor checks unset `GIT_EDITOR`, which agent shells set to `true`.

## Assumptions (AFK)

- Only `SSH_CONNECTION` marks an SSH session (decision 3).
- File names with a single quote work in `rg-edit`. The source command does not search paths with a colon.
- Change name `fix-default-editor` was derived from the task, not given.
- Main specs under `openspec/specs/` keep `code --wait` until archive syncs the deltas, so task 5.1 greps outside `openspec/`.
- This branch is behind `main` (#275 touched the zshrc, the `zsh-config` spec, README and manual); the implement stage merges `origin/main` first.

## Deviations (implement)

- **Hand check 6.1 dropped from the tasks by the owner.** On the personal Mac a new shell has `EDITOR=vim` and the new `zshconfig`; the owner checks the work Mac after the merge.
- **Hand check 6.5 (SSH) dropped by the owner.** Only the automated `rg-edit` tests cover the `SSH_CONNECTION` fallback.
- **`vim` replaces WebStorm LightEdit as the default editor**, decided by the owner after hand check 6.2 failed. This overrides the task definition's first three decisions and its criteria that name `webstorm -e --wait`. `rg-edit` keeps WebStorm, because it does not wait.
- Task 5.1 grep narrowed from "outside `openspec/changes/`" to "outside `openspec/`". Reason: the main specs (`git-config`, `television-rg-edit-channel`) still say `code --wait` until archive syncs the deltas, and `openspec/explorations/git-config-dotfile.md` is historical.

## Risks / Trade-offs

- [The Toolbox launcher wraps arguments with spaces in literal quotes, so WebStorm may receive `"…/my dir/a file.ts"` with the quotes] → the automated test proves the command passes one argument. Hand check 6.4 passed: a path with a space opened at the line through the real launcher.
- [`webstorm <dir> --line N <file>` behavior was first only read in source] → hand check 6.3 passed: with another project open, Enter opened the window of a worktree that was not open, at the matched line.
- [Possible prompt about which window to use, and indexing of a new worktree window] → accepted by the grill.
- [Work Mac may lack `webstorm`] → `rg-edit` falls back to `vim`.

## Migration Plan

Merge, then `chezmoi update` on each Mac (the personal Mac's source is stale; applying from it would undo the nvm fix and the local stopgap). Rollback: revert the PR and `chezmoi update`.
