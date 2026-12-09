# Design

## Context

See proposal.md, Why. Facts from the Claude Code 2.1.335 binary and changelog:

- **Keys**: top-level `autoCompactWindow` is an integer ≥ 100000 only. `modelSettings.<model>.autoCompactWindow` also accepts `"auto"`.
- **Precedence within one file**: a per-model entry beats the top-level key.
- **Precedence across files**: the first file with a value wins, in the order policy > flag > local > project > user. It is not a minimum.
- **Env var**: `CLAUDE_CODE_AUTO_COMPACT_WINDOW` (`k`/`M` suffixes) overrides every settings file and blocks `/autocompact` with a warning.
- **"auto"**: the server map `tengu_glimmering_blanket.windows` (cached in `~/.claude.json`) is 400000 for every current model. It applies only while the resolved settings window is not a number. Changelog 2.1.334: "near 400K on most current 1M models… (rolling out)".
- **`/autocompact`**: saves `modelSettings.<model>.autoCompactWindow` in `~/.claude/settings.json`. The one-time offer (`auto all`, `keep all`) writes there too; the per-account answers live in `~/.claude.json`. `/config` has no auto-compact window row (2.1.333, 2.1.335).
- **Repo**: the merge overlays MANAGED keys and passes everything else through. `modelSettings` is unmanaged today and holds per-model `effortLevel`.
- **Usage**: see proposal.md, Impact. On both Macs most observed auto-compactions fired after about 55 minutes idle, not at the window: 20 of 22 on personal, 33 of 33 on work. Personal has seen two window compactions since 400K reached it (2026-12-01). Work has had no served window through 2.1.333, the newest version in its transcripts.

## Goals / Non-Goals

**Goals:**

- One chezmoi-owned window. Neither server changes nor per-account offer answers can move it.

**Non-Goals:**

- Idle compaction (`idleCompaction`, `CLAUDE_CODE_IDLE_COMPACT_MIN_TOKENS`), which drives most observed compactions. Kept out in the grill: it saves quota on long sessions, and `/config` turns it off per machine.
- `CLAUDE_AUTOCOMPACT_PCT_OVERRIDE`, `CLAUDE_CODE_DISABLE_1M_CONTEXT`, and windows in subagent frontmatter.

## Decisions

### D1. A managed top-level key, not env and not per-model

Confirmed in the grill. MANAGED gets `"autoCompactWindow": 500000`.

- Rejected, the env var: it is a hard lock that blocks `/autocompact` and shows a warning in every session. Overriding it for one session would mean unsetting it in the shell.
- Rejected, managed `modelSettings.<model>.autoCompactWindow`: `modelSettings` and each model path would have to become MERGE_CONTAINERS, or the per-model `effortLevel` entries are lost. It would also change `claude-settings-merge`, and every new model would need a new line.
- Rejected, leaving it unmanaged ("auto"): this is today's state, and the server can change it.
- Trade-off: the key is soft. A per-model `/autocompact` choice overrides it for that model, and chezmoi leaves that choice alone. That is the escape hatch.

### D2. The number: 500000

Chosen by the user in the grill, after the replay in proposal.md, Impact. Its effect, per that replay:

- Personal Mac: no compaction by size (one session in 90 days crossed 500K).
- Work Mac: about 2 compactions a week in main sessions and 2 in subagents, capping peaks of 689K and 796K.
- The other candidates, for comparison: 400K (Anthropic's tuned value) means about 6 a week on the work Mac, 300K about 11–13 on either Mac, and 600K or 1M leaves the work Mac's peaks uncapped.

### D3. The same value on both machine types

Confirmed in the grill. The window is about model quality per session, not about which account pays. A per-type value would need a conditional and a REMOVE entry for no measured gain.

### D4. A bare integer at the top level

`"auto"` and `"400k"` are invalid at the top level. Claude Code ignores an invalid value without a warning and falls back to the served "auto" (QA, 2.1.335), so the test pins the integer type. "Follow Anthropic" would mean not managing the key, which D1 rejects.

## Risks / Trade-offs

- [Anthropic tunes a better per-model value later] → The pin hides it. The changelog reports such changes; revisit when it does.
- [The one-time offer no longer shows] → Intended. It is offered only while the window is not numeric.
- [A per-model `/autocompact` value keeps a model off the pin, `"auto"` included: it hands that model back to the served value] → The live file has none today. The manual says how to clear one: delete the entry. `/autocompact 500k` saves a fixed 500K override instead.
- [Loading the window: a large post-summary base (tools, instruction files) makes Claude Code raise it for one conversation] → Built-in behaviour that only applies while a session is raised. Accepted.

## Migration Plan

- `chezmoi apply` on each machine. The live file gains one top-level key.
- Human check: in a new session, `/autocompact` shows 500K, not "auto".
- Rollback: revert the commit, then delete the key by hand. Claude Code goes back to the served "auto".

## Deviations

### Task 3.2 moved to Workflow follow-up

Decided by the implementing agent (AFK), as an assumption. Task 3.2 needs a live `chezmoi apply` of unmerged branch source and a human reading `/autocompact` in a new interactive session. Applying unmerged source unattended changes settings for every running session on the machine. The acceptance criteria already call it a human check, and the archived `enable-claude-code-mode-personal` change kept the same check under Workflow follow-up. Task 3.1 covers the merge result: from the branch's source, `chezmoi diff` adds only the top-level line.
