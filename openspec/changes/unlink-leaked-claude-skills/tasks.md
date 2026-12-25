# Tasks

No task runs `update-extra` or `skills-claude-unlink` against the real HOME (design.md, Assumptions 5).

## 1. Test first

- [x] 1.1 Give `tests/fixtures/skills-npx-stub.sh` an `update` command that creates relative links under `~/.claude/skills` for the skills a test names, and verify `bun test tests/install-script.test.ts` still passes
- [x] 1.2 Add `tests/skills-claude-unlink.test.ts`: render the helper, run the real skills steps and `_update_extra_step` from `dot_zshrc.tmpl` under `/bin/zsh -f` in a temporary HOME. Cover a leaked, an absolute and a dangling link, a real folder, a foreign link, a skill meant for Claude Code, a shared skills directory, a failed removal and a failed skills step. Verify it fails for the missing helper

## 2. Cleanup

- [x] 2.1 Add `dot_local/bin/executable_skills-claude-unlink.tmpl` as design.md decisions 1, 2, 3 and 5 describe, and verify the scenarios of task 1.2 that exercise it pass
- [x] 2.2 Add the step to `update-extra` right after the skills.sh step, and verify the whole new test file and `tests/claude-swap.test.ts` and `tests/agent-device.test.ts` pass
- [x] 2.3 Add a test that the rendered names equal the `skills add` calls the installer harness logs without `claude-code`, and verify it fails when one installer line is made unmatchable

## 3. Docs

- [x] 3.1 Update the `update-extra` line in `README.md` with the `update-readme` skill, and verify it names the cleanup
- [x] 3.2 Update the `update-extra` and flat `code-review` entries in `docs/manual.html` with the `update-manual` skill, and verify they say what is removed and kept
- [x] 3.3 Update the Matt Pocock row of `.agents/skills/sync-agent-config/parity.md`, and verify it names the cleanup

## 4. Integration

- [x] 4.1 Verify `bun test`, `bun run lint:oxfmt` and `openspec validate unlink-leaked-claude-skills --strict` pass
- [x] 4.2 Verify the review team's `plan` does not list `code-review` under `skipped` as shadowed

## Workflow follow-up

- On each machine, after the merge: `chezmoi update`, then `update-extra` in a new shell, and check that no listed name in `~/.claude/skills` is still a link to `~/.agents/skills/<name>`.
- Archive the change after review.
