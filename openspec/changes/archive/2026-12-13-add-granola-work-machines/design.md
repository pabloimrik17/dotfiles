# Design

## Context

See proposal.md for why. Today every machine type gets the same MCP servers: the
`mcp-global-config` spec forbids template conditionals in the MCP arrays, and
`tests/ibkr-mcp.test.ts` evaluates the raw `MCP_HTTP_SERVERS=(…)` literal in bash and expects 17
entries. GUI casks already have a work-only precedent: the `libreoffice` row sits inside a
`machineType == "work"` guard in `ALL_CASKS`.

Facts checked on 2026-12-13: cask `granola` exists in homebrew/cask with `auto_updates true`,
macOS 13+, app at `/Applications/Granola.app`. Granola's MCP is remote Streamable HTTP with OAuth at
`https://mcp.granola.ai/mcp`
([docs](https://docs.granola.ai/help-center/sharing/integrations/mcp.md)). On the Basic plan it reads
personal and public notes from the last 30 days; transcript and editing tools need a paid plan.
Six write tools work on every plan, Basic included: `create_meeting_note_from_transcript`,
`share_meeting`, `confirm_share_meeting`, `give_feedback`, `switch_workspace`, `sign_out`.

## Goals / Non-Goals

**Goals:**

- Granola's cask and MCP server render only for `work`; personal and unset renders are unchanged.
- The adoption choices from the grill are written down where a user reads them (manual, README).
- Granola's six all-plan write tools prompt before running on `work` (see D4).

**Non-Goals:**

- See the task's non-goals: iOS and web apps, integrations beyond the calendar, Team space, other
  agents, company approval, a Claude Meetings comparison.
- Permission rules for paid-plan write tools; the paid plan is a non-goal (see D4).

## Decisions

### D1. Gate the MCP server with an append after the array literal

On `work`, a single guarded statement after `MCP_HTTP_SERVERS=(…)` appends
`"granola:https://mcp.granola.ai/mcp"`. The literals stay plain bash, so the raw-array readers keep
working and the 17-server baseline stays visible in one place.

Alternative: a `{{ if }}` row inside the literal, like `libreoffice` in `ALL_CASKS`. Rejected:
bash cannot evaluate the raw literal any more, and the "no conditionals" requirement would have to
drop instead of naming one exception.

### D2. Cask row inside the existing work block

`granola|Granola|AI|AI meeting notes` goes in the `{{ if work }}` block after `libreoffice`. The
default `cask_to_app` derivation already yields `Granola`, so no mapping is needed. Category `AI`
puts it in the normal picker (grill decision).

### D3. A work-only manual line in the install script

The definition names only the manual and README for the in-app steps. The install script also prints
a "Manual Installation Required" line for every other OAuth MCP server, so Granola gets one too,
rendered only on `work`: authenticate through `/mcp`; turn on the training opt-out and the consent
message; connect only the calendar.

### D4. Ask rules for the all-plan write tools on work machines

The Basic plan exposes the six write tools listed in Context. Managed settings use
`defaultMode: "auto"`, so a tool matched by no rule goes to the classifier instead of prompting. On
`work`, `permissions.ask` in `dot_claude/modify_settings.json.tmpl` lists each as
`mcp__granola__<tool>`, guarded on `machineType` like the file's other work/personal keys. Exact
names, no wildcard: `mcp__granola__*` would also prompt on reads and on future tools. Read tools get
no rule, the same treatment IBKR's read tools get. Paid-plan write tools get none: the paid plan is a
non-goal.

### D5. Tests render the template per machine type

The count checks render the template for `personal`, `work` and an unset machine type and evaluate
the rendered arrays. `tests/ibkr-mcp.test.ts` keeps its raw-literal count of 17 (still true under
D1), and a rendered work count of 18 is added next to it. `tests/granola-permissions.test.ts` renders
the settings template the same three ways and checks the Granola ask rules.

## Assumptions (AFK, made without the human)

- A1. D1's append over a row inside the literal.
- A2. Cask description `AI meeting notes`.
- A3. D3's install-script line, beyond the docs the definition names.
- A4. D4: ask rules for the six all-plan write tools only; no rules for paid-plan write tools.
- A5. A `Granola MCP` row in `.agents/skills/sync-agent-config/parity.md` records the deliberate
  Claude-Code-only gap, following the IBKR row.
- A6. `openspec validate --strict` warns on two MODIFIED requirements whose descriptions run over
  500 characters. One was already 1,847 characters before this change. The other went from 495 to
  514 when `granola` was added. Existing text was not trimmed to fit, following the schema's rule
  for MODIFIED blocks. Plain `openspec validate` passes.

Made during implementation (no deviation from the proposal):

- A7. The core-cask test also covers an unset machine type (22 rows, no `granola`).
- A8. The install-script line also says not to use Granola on work meetings until the company
  approves it, matching the manual.
- A9. The manual's adoption choices sit in a `Granola (work machines)` section right after the
  work-packages table, since they apply only there.
- A10. The README also names the in-app steps (training opt-out, consent message, calendar only),
  as the task's acceptance criteria and the proposal ask, beyond task 3.1's manual-only wording.
- A11. The main spec `mcp-global-config`'s Purpose line now reads "the shared servers on every machine,
  plus work-only servers (`granola`) on a `work` machine". The old "every Claude Code session across
  all machines" is untrue after this change, and a delta spec cannot change a Purpose. No requirement
  changes.

## Risks / Trade-offs

- [Granola is used on work meetings before the company approves it] → The install sends nothing.
  The manual and the install-script line say approval comes first.
- [US-only data residency] → Recorded in the manual. Turning on the training opt-out is a listed
  step.
- [The cask's app path changes upstream] → The existing-app check then reinstalls over it, which is
  harmless. The cask auto-updates.

## Migration Plan

A work machine picks it up on its next `chezmoi apply`. Rollback: revert the commit, then
`claude mcp remove --scope user granola` and `brew uninstall --cask granola` by hand. The script
never removes what it installed.
