# Tasks

## 1. Branch

- [x] 1.1 Merge `origin/main` into this branch (plain merge, no force push) and resolve any conflict in `dot_zshrc.tmpl`, README or manual; verify `bun test` passes before other edits.

## 2. Default editor in the zshrc

- [x] 2.1 Write `tests/default-editor.test.ts` first (design decision 9): evaluate the rendered zshrc's `EDITOR` and `VISUAL` lines in `zsh -f` and assert both are `vim`. Verify it fails.
- [x] 2.2 In `dot_zshrc.tmpl`, set `EDITOR` and `VISUAL` to `vim` where the `code --wait` exports were (design decisions 1–2). Verify `bun test` passes, `tests/agent-shell.test.ts` included.
- [x] 2.3 Change `zshconfig` to `alias zshconfig='${=EDITOR} ~/.zshrc'`; add a test that runs it with `EDITOR` set to a stub plus flags and asserts the argv. Verify with `bun test`.
- [x] 2.4 Update `docs/manual.html` (run `update-manual`): the `zshconfig` row ("in VS Code" → default editor), the default-editor behavior, and `${=EDITOR} ~/.ticker.yaml` in the encrypted-file flow. Update `README.md` (`update-readme`) to `${=EDITOR} ~/.ticker.yaml`. Verify `bun run lint:oxfmt` passes.

## 3. Git

- [x] 3.1 Add a test that renders `dot_gitconfig.tmpl` and asserts no `editor` key under `[core]`; verify it fails, then drop `editor = code --wait` and verify it passes.

## 4. rg-edit channel

- [x] 4.1 Write `tests/rg-edit.test.ts` first (design decision 9): WebStorm in a git worktree, outside a repo, a path with spaces, and both fallbacks; run under `zsh -c` and `sh -c`; assert the stub's argv (absolute path, `--line N` before the file, worktree root first). Verify it fails.
- [x] 4.2 Rewrite `[actions.open].command` in `dot_config/television/cable/rg-edit.toml` (design decisions 5–7), leave `requirements` as is. Verify `bun test tests/rg-edit.test.ts` passes.
- [x] 4.3 Update both manual `rg-edit` mentions ("opens `$EDITOR` at `file:line`") to WebStorm in the file's worktree, `vim` over SSH or without WebStorm. Verify `bun run lint:oxfmt`.

## 5. Integration

- [x] 5.1 Run `bun test`, `bun run lint:oxfmt` and `openspec validate fix-default-editor --strict`; all pass. `git grep -n "code --wait" -- ':!openspec/'` finds nothing.

## 6. Machine checks (HITL)

- [ ] 6.1 On each Mac, `chezmoi update` (or `chezmoi apply --source` this worktree before merge); in a new shell `echo $EDITOR` prints `vim` and `alias zshconfig` shows `${=EDITOR}`. On the work Mac record whether `webstorm` exists (only `rg-edit` uses it).
- [x] 6.2 `env -u GIT_EDITOR git commit` (no `-m`) and `greptile environment setup-script edit` open `vim` in the terminal and continue when it exits.
- [x] 6.3 `tv rg-edit` in a worktree with no open window, while another project is open: Enter opens that worktree's window at the matched line.
- [x] 6.4 `tv rg-edit` on a file whose path has a space opens it at the line through the real Toolbox launcher; if not, report it as a deviation in the PR.
- [ ] 6.6 `zshconfig` and `${=EDITOR} ~/.ticker.yaml` open the files.

## Skipped by the owner

- 6.5 (SSH: `rg-edit` opens `vim`). The owner dropped it on 2026-12-19; the automated tests cover the `SSH_CONNECTION` fallback.

## Workflow follow-up

- Archive the change after merge and the machine checks.
