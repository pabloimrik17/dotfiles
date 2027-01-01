# Tasks

No task runs the installer or `skills add` against the real HOME.

## 1. A missing skill is a warning

- [ ] 1.1 Extend `tests/fixtures/skills-npx-stub.sh` with a list of names missing upstream (prints `SKILLS_NO_MATCHING_SKILLS`, exits 1) and another error code for the names in `FAIL_ADDS`, and make the Group 9 harness use the script's real step helpers (design.md, decision 7). Verify `bun test tests/install-script.test.ts tests/skills-claude-unlink.test.ts` still passes
- [ ] 1.2 Add failing tests for the scenarios of "A skill missing upstream does not fail the script", with the end of the script included: exit 0 with the summary, two missing skills, a missing skill beside a counted error, a generic failure, a failed removal that prints the same code, and no missing skill. Verify they fail for the missing behaviour
- [ ] 1.3 Split `run_claude_step`, classify the failure in `install_skill` and print the final summary (decisions 1 and 2). Verify the tests of 1.2 pass and a failed plugin step is still a counted error

## 2. CodeRabbit's new names

- [ ] 2.1 Give the stub a lock file with `source` and `skillPath` per skill, written by `add` and `remove`, and seeded by the harness. Let the harness hide `jq` from the script while the stub keeps an absolute path to it: the PATH of the tests includes `/usr/bin`, which has a `jq` on macOS. Verify the existing tests still pass and that a run with `jq` hidden prints the existing "jq is not available" warning
- [ ] 2.2 Update the existing CodeRabbit tests to the new names and add failing ones for each scenario of the `coderabbit-skills` delta: clean Mac, MCP path, old path, second run, failed replacement, other sources, each unreadable-lock case, a lock under `XDG_STATE_HOME`, `autofix` removed, kept after a failed or missing replacement, and kept from another source. Verify they fail for the missing behaviour
- [ ] 2.3 Install both skills by their upstream names and add the replacement and the two cleanups, in the order of decision 4. Verify the tests of 2.2 pass, and that Matt Pocock's `code-review` is still installed in the same run that removes the old one
- [ ] 2.4 Change the two non-macOS instruction lines. Verify with a test that the Linux render has both new commands and no CodeRabbit line with `--rename`, `code-review` or `autofix` as the skill name
- [ ] 2.5 Make "a failed re-read of the skills list keeps the earlier list" check `slidev` (decision 7). Verify it fails when `refresh_installed_skills` is temporarily made to empty the list

## 3. Docs

- [ ] 3.1 Update the `/coderabbit-review` and `/autofix` rows of `docs/manual.html` with the `update-manual` skill: the first is no longer described as renamed, the second becomes `/coderabbit-autofix`. Verify the manual has no `/autofix` entry left
- [ ] 3.2 Update the Purpose of `openspec/specs/coderabbit-skills/spec.md`, which a delta cannot change, to name `coderabbit-review` and `coderabbit-autofix`. Verify it mentions no rename

## 4. Integration

- [ ] 4.1 Verify `bun test`, `bun run lint:oxfmt` and the OpenSpec validation command of `.github/workflows/ci.yml` pass
- [ ] 4.2 With the real skills.sh in a temporary HOME, install the MCP version (`--skill code-review --rename coderabbit-review`), then run Group 9's CodeRabbit steps twice. Verify the lock ends at `skills/coderabbit-review/SKILL.md`, `coderabbit-autofix` is installed, and the second run adds nothing
- [ ] 4.3 With the real skills.sh in a temporary HOME, run the script's `install_skill` for `autofix` from `coderabbitai/skills`. Verify it warns and counts no error

## Workflow follow-up

- On the Mac with the uncommitted quick patch, discard it in the chezmoi source before `chezmoi update`.
- After the merge, run `chezmoi update` on each Mac and check `skills list -g`: `coderabbit-review` and `coderabbit-autofix`, no `autofix`, and no `code-review` from `coderabbitai/skills`.
- Close agentic-task-v9ls and agentic-task-8817 when this ships.
- Archive the change after review.
