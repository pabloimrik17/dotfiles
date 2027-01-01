# Design

## Context

See proposal.md - Why. Facts that shape the approach, checked on 2027-01-01 with skills.sh 1.13.1 and `coderabbitai/skills` at e021108f:

- Upstream has `skills/coderabbit-review` and `skills/coderabbit-autofix`, plus `packaging/mcp/skills/code-review`. The last one is not listed by `skills add --list`, but `--skill code-review` still finds it.
- `skills list -g --json` gives each skill's source, `renamedFrom` and status, but not its upstream path. Only the lock file has `skillPath`. A Mac with the MCP version has `renamedFrom: null`, so the list cannot tell it from the standalone skill.
- skills.sh keeps the global lock at `$XDG_STATE_HOME/skills/.skill-lock.json` when `XDG_STATE_HOME` is set, else at `~/.agents/.skill-lock.json`. Its entries sit under `.skills["<name>"]`.
- Adding the standalone skill over the MCP one replaces its files and its `skillPath`.
- `skills add` with one missing skill exits 1 and prints `SKILLS_NO_MATCHING_SKILLS`, also through the pseudo-terminal that `run_claude_step` uses. `skills remove` can print the same code. With two `--skill` flags and one missing, `add` exits 0.
- `run_claude_step` is shared with plugins and MCP servers. It deletes the command's output and always returns 0. The Group 9 tests replace it with a stub.

## Goals / Non-Goals

**Goals:** every older CodeRabbit install ends in the same state after one run, without ever leaving a Mac with neither the old nor the new skill; the missing-skill rule is tested through the real code, not a stub.

**Non-Goals:** a general migration list for renamed skills; recognising the code in plugin, MCP or `skills remove` failures.

## Decisions

### 1. Only `skills add` recognises a missing skill

Split `run_claude_step` into its two halves, at the top of the script: one runs a command in a pseudo-terminal and keeps its output in a file, the other reports a failure (error, output, Bun noise filter). `run_claude_step` composes them and behaves as today. `install_skill` uses the same halves, with one check between them: a non-zero exit whose output contains `SKILLS_NO_MATCHING_SKILLS` is a warning and is recorded, and anything else goes to the failure report. Each call keeps a single `--skill`.

Rejected: a check inside `run_claude_step`, which would also cover plugins, MCP servers and `skills remove`; copying the pseudo-terminal code into Group 9.

`SKILLS_NO_VALID_SKILLS`, a source with no skill at all, stays a counted error: it means that the repository is broken or moved, not that one skill was dropped.

### 2. The final summary names the missing skills before the error check

An array beside `ERRORS` holds `<source> → <skill>`. The end of the script prints one warning with all of them before `if [ "$ERRORS" -gt 0 ]`, so they show whether the script exits 0 or 1. The text says that the skill no longer exists upstream and that the install script needs the edit. The block is shared with the non-macOS render, where the array is always empty.

Exiting 0 means chezmoi does not run the script again until it changes. That is intended: the fix is an edit to this script.

### 3. The installed path comes from the lock file

Before the `coderabbit-review` step, when the list has that skill with a status other than `missing`, read its lock entry with `jq`, at the path that skills.sh uses (`XDG_STATE_HOME` included):

| Lock entry                                                             | Action                                          |
| ---------------------------------------------------------------------- | ----------------------------------------------- |
| source `coderabbitai/skills`, path `skills/coderabbit-review/SKILL.md` | skip, as installed                              |
| source `coderabbitai/skills`, any other path                           | run `skills add` again, over the installed copy |
| another source                                                         | skip, as installed                              |
| no file, invalid JSON, no entry, no `skillPath`, or no `jq`            | warn and skip                                   |

A skill that is not listed, or is `missing`, goes through the normal install. `install_skill` skips any listed skill, so the replacement bypasses that skip check, and only that: it runs the same `skills add` with the same failure handling (decision 1). It does not remove first, so a failure leaves the old copy. Reinstalling when the lock is unreadable was rejected: it could repeat on every run.

### 4. Order of the CodeRabbit steps

1. `coderabbit-review`, installed or replaced (decision 3).
2. `coderabbit-autofix`.
3. Read the skills list again.
4. Remove the old `code-review`, under the spec's conditions.
5. Remove the old `autofix`, under the spec's conditions.
6. Read the list again if 4 or 5 ran.

All of it stays before Matt Pocock's `code-review`, which needs the list read after step 4. Without `jq`, steps 4 and 5 only warn, as the `code-review` cleanup does today.

Step 4 drops the condition on the replacement's `renamedFrom`, but keeps `renamedFrom == null` on the old `code-review`: another CodeRabbit skill renamed to that name is the user's own. A `coderabbit-review` whose replacement failed in step 1 still counts as the replacement, because it is a working CodeRabbit review skill, as today.

### 5. The rename argument of `install_skill` stays

No installer line uses it after this change. It stays because `skills-claude-unlink` reads it from the installer, and the `extra-updates-command` spec and a test cover a renamed line. Removing it would widen this change to that capability.

### 6. Specs without a delta

- `matt-pocock-skills`: its conditions on the old CodeRabbit copy still hold, and "reports the failure and continues" covers a warning.
- `managed-step-failure-visibility`: the warning and the final summary are the visible report it demands.
- `typesafe-skill-install` and `agent-device-install`: neither says that a failed `skills add` is counted.

No ADR and no glossary change: the choices are easy to reverse and add no term.

### 7. Tests run the real helpers

The Group 9 harness takes `run_claude_step` and its halves from the rendered script, not from the stub in `shellHelpers`, so the missing-skill rule runs as shipped. A test runs the end of the script after Group 9 and checks the exit code and the summary.

The skills stub keeps a lock file, prints the `SKILLS_NO_MATCHING_SKILLS` code for the names a test marks as missing, and prints another code for generic failures. `tests/skills-claude-unlink.test.ts` shares the stub and must keep passing.

"A failed re-read of the skills list keeps the earlier list" must check a skill installed after the re-read. `coderabbit-autofix` is now installed before it, so the test seeds `slidev` and expects no `skills add` for it.

## Assumptions

Made without a human (the task is AFK):

1. The warning rule covers every skills.sh skill of the group, not only CodeRabbit's. The definition says "a skill missing upstream", so four sibling specs get a delta that the definition does not list.
2. A source with no skills at all (`SKILLS_NO_VALID_SKILLS`) is a counted error.
3. When the lock cannot be read, a warning and no reinstall is better than a reinstall on every run.
4. An `autofix` from `coderabbitai/skills` is removed even if it was renamed: the definition's only condition is its source.
5. The old `code-review` may go when the `coderabbit-review` in place is still the MCP version, as it does today.
6. The unused rename argument stays (decision 5).

Made during the implementation:

7. Without `jq`, a listed `coderabbit-review` counts as installed even when its status is `missing`, because the script cannot read the status: it warns and keeps it.
8. A lock entry from another source without a `skillPath` gets the "cannot check" warning. It fits two rows of the table in decision 3, and neither reinstalls.
9. When the first `skills list` fails, `coderabbit-review` goes through the normal install, like every other skill.

Made during the verification:

10. Two scenario titles of the old `code-review` removal still named a rename that the installer no longer does. They are corrected in the delta and also directly in the main spec, because a MODIFIED block must keep the scenarios of the current spec, so the delta alone cannot retitle them.

## Risks / Trade-offs

- [skills.sh renames its error code] → a missing skill counts as an error again, as today: loud, not silent.
- [skills.sh moves or changes its lock file] → the script warns and keeps the installed copy.
- [CodeRabbit moves `skills/coderabbit-review`] → each run of the script reinstalls it. chezmoi runs the script only when it changes, so this is rare and harmless.
- [The stub cannot prove which upstream path a name resolves to] → one check with the real CLI in a temporary HOME (tasks.md, 4.2).
- [Exit 0 hides a missing skill on later applies] → accepted in the grill; the final summary names it in the run that finds it.

## Migration Plan

The next `chezmoi apply` after the merge moves each Mac. One Mac has an uncommitted quick patch of this script in its chezmoi source: discard it before updating. Rollback is a revert, but the old script fails again on `autofix`.
