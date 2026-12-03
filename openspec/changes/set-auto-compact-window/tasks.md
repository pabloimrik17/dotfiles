# Tasks

## 1. Managed key and its tests

- [x] 1.1 Add `tests/claude-auto-compact.test.ts`. Render the template for `personal`, `work` and unset (`chezmoi execute-template --override-data`, as in `tests/claude-code-mode.test.ts`). Merge onto `{}` and onto live files, and assert every scenario in `specs/claude-user-preferences/spec.md`, including that the value is a JSON integer. Verify the new tests fail before 1.2.
- [x] 1.2 In `dot_claude/modify_settings.json.tmpl`, add `"autoCompactWindow": 500000` to MANAGED in alphabetical position, after `attribution`. Leave `modelSettings` out of MANAGED and MERGE_CONTAINERS. Verify that `bun test tests/claude-auto-compact.test.ts` passes.
- [x] 1.3 Verify that `bun test` (the whole suite) and `openspec validate set-auto-compact-window --strict` pass.

## 2. Docs

- [x] 2.1 Add an "Auto-compact window" entry to `docs/manual.html` next to "Code Mode". Cover: the pinned value, that `/autocompact` saves a per-model override that wins and survives apply, how to clear one (delete the `modelSettings.<model>.autoCompactWindow` entry, or run `/autocompact 500k`; `/autocompact auto` saves `"auto"` for that model and hands it back to Anthropic's served value), and `CLAUDE_CODE_AUTO_COMPACT_WINDOW` for a single launch. Use the `update-manual` skill. Verify that `bun run lint:oxfmt` passes.

## 3. Integration checks

- [x] 3.1 On the personal machine, verify that `chezmoi diff ~/.claude/settings.json` from the branch's source adds only the top-level `autoCompactWindow` line, and that the per-model `effortLevel` entries are untouched.

## Workflow follow-up

- On the personal machine after apply, in a new session, `/config` "Auto-compact window" (or `/autocompact`) shows 500K for the session model, and not "auto" (human check; was task 3.2, see design.md, Deviations).
- On the work machine after merge: `chezmoi apply`, then the same check (human check).
