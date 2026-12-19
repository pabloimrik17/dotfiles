# Proposal

## Why

`EDITOR`, `VISUAL` and git's `core.editor` are `code --wait`, but no `code` command exists on the personal Mac, so every tool that opens an editor fails (`greptile environment setup-script edit` died with `spawn code ENOENT` on 2026-12-16). The `zshconfig` alias fails the same way. The television `rg-edit` channel and the documented `$EDITOR ~/.ticker.yaml` would fail even with `code` installed: zsh does not split a variable into words, and `-g file:line` is VS Code syntax.

## What Changes

- `dot_zshrc.tmpl` picks `EDITOR` when the shell starts: `webstorm -e --wait` (WebStorm LightEdit) when `SSH_CONNECTION` is unset and `webstorm` is on `PATH`, otherwise `vim`. `VISUAL` gets the same value.
- `dot_gitconfig.tmpl` drops `core.editor`; git uses `VISUAL`, then `EDITOR`.
- `rg-edit` stops using `$EDITOR`. Enter runs `webstorm <worktree root> --line N <file>` (full WebStorm, the file's own worktree as project), only `webstorm --line N <file>` outside a git repository, and `vim +N <file>` under the fallback conditions.
- `zshconfig` opens `~/.zshrc` in the default editor.
- README and manual show `${=EDITOR} ~/.ticker.yaml`, and describe the new `rg-edit` and `zshconfig` behavior.

## Capabilities

### New Capabilities

_(none)_

### Modified Capabilities

- `zsh-config`: new requirements for the default-editor selection and for `zshconfig`.
- `git-config`: "Core settings" drops `editor = code --wait`.
- `television-rg-edit-channel`: Enter opens WebStorm at the line in the file's worktree, or `vim` under the fallback.

## Impact

- Changed: `dot_zshrc.tmpl`, `dot_gitconfig.tmpl`, `dot_config/television/cable/rg-edit.toml`, `README.md`, `docs/manual.html`.
- New tests under `tests/` for both `EDITOR` branches and the `rg-edit` command.
- Shells that never read the zshrc get git's default editor, `vi`.
- Unchanged: the agent-of-empires sandbox `EDITOR` passthrough and worktrunk's `mc` alias (`${EDITOR:-vi}` under `sh`, which splits words).
- Task: `agentic-task-8qnu`.
