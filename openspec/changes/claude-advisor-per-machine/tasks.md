# Tasks

## 1. Managed key and its tests

- [x] 1.1 Add `tests/claude-advisor.test.ts`, modelled on `tests/claude-code-mode.test.ts`: render the template for `work`, `personal` and an unset machine type, merge onto `{}` and onto live files, and assert every scenario in `specs/claude-user-preferences/spec.md`. Verify that the new tests fail before 1.2.
- [x] 1.2 In MANAGED in `dot_claude/modify_settings.json.tmpl`, add `"advisorModel"` first, behind `eq (get . "machineType" | default "") "work"`: `"fable"`, else `"opus"` (D5). Leave `REMOVE` and `MERGE_CONTAINERS` unchanged. Verify that `bun test tests/claude-advisor.test.ts` passes.
- [x] 1.3 Verify that the whole `bun test` suite passes, including `claude-code-mode`, `claude-settings-hooks` and `knowledge-base-settings`, and that `openspec validate claude-advisor-per-machine --strict` passes.

## 2. Docs

- [x] 2.1 Use the `update-manual` skill to add an "Advisor" entry to the Claude Code section of `docs/manual.html`, next to "Code Mode". It covers: `fable` on work and `opus` elsewhere; an apply undoes `/advisor`, including `off`; `/advisor <model>` + `/clear` and `claude --settings '{"advisorModel":"opus"}'` as overrides; the change applies from the next launch; the Fable allowance limit and the employer-billing risk if usage credits are turned on; the path of the exploration note. Verify that `bun run lint:oxfmt` passes.

## 3. Integration checks

- [x] 3.1 On the personal machine, verify that `chezmoi diff ~/.claude/settings.json` from this branch's source shows no `advisorModel` line.
- [x] 3.2 Render with `machineType=work` locally (`--override-data`), merge a copy of the personal live file, and verify exactly two differences: `advisorModel` goes from `"opus"` to `"fable"`, and `env.CLAUDE_CODE_EXPERIMENTAL_CODE_MODE` is removed (the existing Code Mode rule).

## Workflow follow-up

- On the work machine after merge and apply, a new `claude` session that calls the advisor shows Fable advisor usage in `/usage` (human check; the setting alone survives a silent drop).
- Archive the change once that check passes.
