# Tasks

## 1. Claude shim

- [x] 1.1 In `tests/claude-node-launch.test.ts`, cover both command names in both argument forms on resume, a fresh `--session-id` launch that keeps its instruction, and a mismatched reference left unchanged; verify the new-name cases fail
- [x] 1.2 In `dot_local/bin/shims/executable_claude`, strip `/autonomous:review-team <ref>` and `/review-team <ref>`, as one argument or two; verify `bun test tests/claude-node-launch.test.ts` passes

## 2. Review registration

- [x] 2.1 In `tests/ghd-aoe.test.ts`, expect `/autonomous:review-team owner/repo#N` at registration and no instruction of either name sent on resume; verify the registration case fails
- [x] 2.2 In `dot_local/lib/ghd-aoe.ts`, register reviews with the new instruction; verify `bun test tests/ghd-aoe.test.ts` passes

## 3. Old command and manual

- [x] 3.1 Delete `dot_claude/commands/review-team.md` and add `.claude/commands/review-team.md` to `.chezmoiremove`; verify with this checkout as source and a scratch destination seeded with that file and another command (`chezmoi apply --source . --destination <tmp> --persistent-state <tmp>/state.boltdb --exclude scripts,externals`) that only the first is removed
- [x] 3.2 Update the `F` row of `docs/manual.html` to name `/autonomous:review-team`, without a fixed agent count, reporting in-session and posting nothing to the PR; verify no `<code>/review-team</code>` remains in the file

## 4. Resuming a stopped review

- [x] 4.1 Pass the instruction to claude as one argument and make the fake aoe split it like the real one; verify `bun test tests/ghd-aoe.test.ts` passes
- [x] 4.2 Register reviews so that AoE records their conversation, and refuse a started review whose conversation is missing, in `ghd-aoe` and in the shim; verify `bun test tests/ghd-aoe.test.ts tests/claude-node-launch.test.ts` passes

## 5. Integration

- [x] 5.1 Run `bun test`, `bun run lint:oxfmt`, `bun run lint:fallow` and `openspec validate point-review-key-at-review-team-skill`; verify all pass
