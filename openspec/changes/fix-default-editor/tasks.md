# Tasks

## 1. Branch

- [x] 1.1 Merge `origin/main` into this branch (plain merge, no force push) and resolve any conflict in `dot_zshrc.tmpl`, README or manual; verify `bun test` passes before other edits.

## 2. Default editor in the zshrc

- [ ] 2.1 Write `tests/default-editor.test.ts` first (design decision 9): extract the `# >>> default editor >>>` block, run it in `zsh -f` with a stub `webstorm` on/off `PATH` and `SSH_CONNECTION` set/unset; assert `EDITOR` and `VISUAL`. Also assert the block comes after every `PATH` change and before the agent shell block. Verify it fails.
- [ ] 2.2 In `dot_zshrc.tmpl`, drop the two `code --wait` exports and add the marked block after the last `PATH` change (design decisions 1–3). Read `experiments:writing-comments` first; the comment names `rg-edit` as the other copy of the condition. Verify `bun test` passes, `tests/agent-shell.test.ts` included.
- [ ] 2.3 Change `zshconfig` to `alias zshconfig='${=EDITOR} ~/.zshrc'`; add a test that runs it with `EDITOR` set to a stub plus flags and asserts the argv. Verify with `bun test`.
- [ ] 2.4 Update `docs/manual.html` (run `update-manual`): the `zshconfig` row ("in VS Code" → default editor), the default-editor behavior, and `${=EDITOR} ~/.ticker.yaml` in the encrypted-file flow. Update `README.md` (`update-readme`) to `${=EDITOR} ~/.ticker.yaml`. Verify `bun run lint:oxfmt` passes.

## 3. Git

- [ ] 3.1 Add a test that renders `dot_gitconfig.tmpl` and asserts no `editor` key under `[core]`; verify it fails, then drop `editor = code --wait` and verify it passes.

## 4. rg-edit channel

- [ ] 4.1 Write `tests/rg-edit.test.ts` first (design decision 9): WebStorm in a git worktree, outside a repo, a path with spaces, and both fallbacks; run under `zsh -c` and `sh -c`; assert the stub's argv (absolute path, `--line N` before the file, worktree root first). Verify it fails.
- [ ] 4.2 Rewrite `[actions.open].command` in `dot_config/television/cable/rg-edit.toml` (design decisions 5–7), with a comment naming the zshrc block as the other copy of the condition; leave `requirements` as is. Verify `bun test tests/rg-edit.test.ts` passes.
- [ ] 4.3 Update both manual `rg-edit` mentions ("opens `$EDITOR` at `file:line`") to WebStorm in the file's worktree, `vim` over SSH or without WebStorm. Verify `bun run lint:oxfmt`.

## 5. Integration

- [ ] 5.1 Run `bun test`, `bun run lint:oxfmt` and `openspec validate fix-default-editor --strict`; all pass. `git grep -n "code --wait"` outside `openspec/changes/` finds nothing.

## 6. Machine checks (HITL)

- [ ] 6.1 On each Mac, `chezmoi update` (or `chezmoi apply --source` this worktree before merge); in a new shell `echo $EDITOR` and `command -v ${=EDITOR}[1]` succeed. On the work Mac record whether it is `webstorm` or `vim`.
- [ ] 6.2 `env -u GIT_EDITOR git commit` (no `-m`) and `greptile environment setup-script edit` open LightEdit and return only when the file is closed.
- [ ] 6.3 `tv rg-edit` in a worktree with no open window, while another project is open: Enter opens that worktree's window at the matched line.
- [ ] 6.4 `tv rg-edit` on a file whose path has a space opens it at the line through the real Toolbox launcher; if not, report it as a deviation in the PR.
- [ ] 6.5 Over SSH (`ssh localhost` or another Mac), `echo $EDITOR` prints `vim` and `rg-edit` opens `vim` at the line.
- [ ] 6.6 `zshconfig` and `${=EDITOR} ~/.ticker.yaml` open the files.

## Workflow follow-up

- Archive the change after merge and the machine checks.
