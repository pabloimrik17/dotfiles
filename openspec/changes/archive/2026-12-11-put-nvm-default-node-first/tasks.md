# Tasks

## 1. Shared resolution block

- [x] 1.1 Add `.chezmoitemplates/nvm-default-node`: the zsh block of design decision 1 and 2 (default `NVM_DIR`, alias chain to 10 hops, major and highest fallbacks, `path=(dir ${path:#dir})`, all inside `() { ... }`). Read `experiments:writing-comments` first.
- [x] 1.2 Add `tests/nvm-default-node.test.ts`: render the partial with `renderTemplate`, run it in `zsh -f` against a fake `NVM_DIR`, and cover every scenario of "nvm's default Node is resolved from its default alias" plus "Entry appears once". Assert empty stdout and stderr and no leftover variables. Verify with `bun test tests/nvm-default-node.test.ts`.

## 2. `.zshrc` pre-seed

- [x] 2.1 Replace the "Pre-seed PATH" block in `dot_zshrc.tmpl` with `{{ template "nvm-default-node" . }}`, at the same place (after `source $ZSH/oh-my-zsh.sh`).
- [x] 2.2 Extend the test: render `dot_zshrc.tmpl` for darwin arm64 and amd64 and assert it holds the partial's text once and no `sort -V` pre-seed. Verify with `bun test`.

## 3. Managed `~/.zprofile`

- [x] 3.1 Add `modify_dot_zprofile.tmpl` (POSIX sh, design decision 3 and 4): drop every marked block, keep other lines byte-for-byte, add a missing final newline, append the block, fail on an unterminated block. List it in `.oxfmtignore` beside the other `modify_` scripts.
- [x] 3.2 Test the merge in `tests/nvm-default-node.test.ts`: missing and empty input, Docker Desktop and Toolbox lines, block absent, once, twice, followed by an appended line, no trailing newline, unterminated block (non-zero exit, empty stdout). Verify with `bun test`.
- [x] 3.3 Test the integration: run the reproduction in a sandbox `HOME` whose `.zprofile` is the merge output and whose inherited `PATH` puts a fake Homebrew bin before nvm's; assert nvm's default `bin/` is first, once. Verify with `bun test`.

## 4. Install script pin

- [x] 4.1 In `run_onchange_install-packages.sh.tmpl` Group 6: `NODE_VERSION="26.13.1"`, the three-item pre-scan, the prompt naming the version, `nvm install` only when missing, `nvm alias default` only when it differs and the version is installed, then `nvm use default` (design decision 5).
- [x] 4.2 Update `tests/install-script.test.ts`: `3/3 installed` without prompt; fresh setup; another version installed; only the alias differs; install fails with the alias unchanged and shims still retired; existing `2/2` and `nvm install --lts` assertions replaced. Verify with `bun test tests/install-script.test.ts`.

## 5. Docs

- [x] 5.1 Run `update-manual` and update `docs/manual.html`: the login-shell block, the default-alias pre-seed, and the pinned Node in the bootstrap section. Verify the shim table's "No `.nvmrc`" row still matches.
- [x] 5.2 Run `bun test`, `bun run lint:oxfmt` and `openspec validate put-nvm-default-node-first --strict`; all pass.

## 6. Machine checks (HITL)

- [x] 6.1 On each Mac, `chezmoi apply --source` this worktree (or `chezmoi update` after merge) and answer yes to the NVM/Node prompt; `~/.nvm/alias/default` reads `26.13.1` and that version is installed.
- [x] 6.2 `~/.zprofile` keeps its installer line unchanged, followed by the block.
- [x] 6.3 Run the task's reproduction with `TERM=dumb` in step 1; step 2 prints nvm's default entry before `/opt/homebrew/bin` (Apple Silicon) or `/usr/local/bin` (Intel).
- [x] 6.4 From a directory with no `.nvmrc`, `rex run -- claude`; in that session `command -v node` and a hook's `node --version` give nvm's default.
- [x] 6.5 An interactive and a non-interactive login shell print the same first nvm entry, once.

## Workflow follow-up

- Archive the change after merge and the machine checks.
- Snapshot precedence is tracked in agentic-task-94cd.
- The lazy omz nvm `node` function in Claude Code's Bash tool (found in 6.4) is tracked in agentic-task-2pqn.
