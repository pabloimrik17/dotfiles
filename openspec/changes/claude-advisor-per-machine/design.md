# Design

## Context

`dot_claude/modify_settings.json.tmpl` overlays MANAGED keys onto the live `~/.claude/settings.json` (`claude-settings-merge`). Machine-type branches already exist there for Code Mode. Every advisor option is in `openspec/explorations/claude-advisor-options-2026-12-03.md`. The facts that shape this design:

- `advisorModel` is the only advisor setting. `/advisor` writes it to the user settings file, the one chezmoi manages, and `/advisor off` deletes it.
- An interactive session fixes its advisor at launch. Later edits to the file reach only new sessions.
- A Fable advisor on an account that cannot pay for Fable drops silently, with no fallback model.
- The work Mac enrolls only the **Work accounts**. The personal Mac rotates through **Personal accounts** and the work accounts' surplus.

## Goals / Non-Goals

**Goals:**

- Choose the advisor model in the source, per machine type.

**Non-Goals:**

- Choosing the advisor per active account.
- Managing `CLAUDE_CODE_DISABLE_ADVISOR_TOOL`, `availableModels` or the `claude` shim.
- Switching the work Mac to Opus when the Fable allowance runs out.

## Decisions

### D1. Machine type, not active account

On the work Mac the active account is always a work account, so machine type gives the same answer as a per-account rule there. On the personal Mac the user picked fixed Opus.

Alternatives considered:
- **The `claude` shim passes `--settings` based on `oauthAccount.organizationType`.** This works at launch only. Autoswitch moves running sessions every few minutes, and a Fable session moved to a Pro account loses its advisor without notice. It also spends the work accounts' Fable window from the personal Mac, against the work Mac's **Reserve**.
- **A launchd watcher rewrites `settings.json` after each switch.** It reaches only new sessions, and it competes with `/advisor` for the same key. claude-swap has no post-switch hook (realiti4/claude-swap#577 is open and covers only engine switches).
- **A `CLAUDE_CONFIG_DIR` per account.** This splits all Claude Code state per account, far beyond this change.

### D2. Family aliases, not model IDs

`"fable"` and `"opus"` follow Claude Code's current version of each family. A pinned ID such as `claude-opus-5-5` would go stale with each model release. Version pinning in this repo applies to brew tools, not model aliases.

### D3. A leaf the apply enforces

`advisorModel` sits outside `MERGE_CONTAINERS`, like `tui` and `effortLevel`. The user chose this over leaving it unmanaged or seeding it only when absent. A seed rule could not tell "never set" from `/advisor off`, because both leave the key absent. To change the advisor between applies, use `/advisor <model>` and then `/clear` until the next apply. For a single launch, use `claude --settings '{"advisorModel":"opus"}'`.

### D4. An unset machine type renders Opus

Opus is valid as advisor on every enrolled account. Fable would silently remove the advisor on a Pro account. The branch tests only for `work`, so every other value, unset included, renders `"opus"`.

### D5. Template shape

`"advisorModel": {{ if eq (get . "machineType" | default "") "work" }}"fable"{{ else }}"opus"{{ end }},` goes first in MANAGED, keeping its keys in alphabetical order. `REMOVE` gets no entry, because every machine type renders the key. A new key appends at the end of a live file that lacks it, and an existing key keeps its position, so the personal Mac's live `"opus"` gives a clean `chezmoi diff`.

## Risks / Trade-offs

- [The work Mac uses up the Fable allowance, 50% of the weekly limit on a Team premium seat] → The advisor drops silently until the weekly reset, because the org has usage credits off. The manual documents `/advisor opus` + `/clear` as the stopgap.
- [The work org turns on usage credits] → Fable overage consent is already stored for that org, so Fable past the allowance would bill the employer. The manual states this.
- [The Fable allowance is assumed to be included] → Verified on 2026-12-03: `claude -p --advisor fable` on `work`, with org usage credits off, returned a `claude-fable-5-2` advisor call in `modelUsage`. The call could only come from the included allowance. The work-Mac follow-up re-checks it in `/usage`.
- [Running sessions keep their old advisor after an apply] → It applies from the next launch. The manual says so.
- [`/advisor` edits the managed file] → `chezmoi diff` shows drift until the next apply, as with `tui`.

## Deviations

- Task 2.1 asked for a link to the exploration note. The manual shows repo files as `<code>` paths, never links, so the entry carries the note's path.

## Migration Plan

- Personal Mac: the live value is already `"opus"`, so there is no diff.
- Work Mac: the next apply writes `"fable"`, and new sessions use it.
- Rollback: revert the template line. The key then stays in the live file, unmanaged, with its last value.
