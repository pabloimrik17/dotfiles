# Proposal

## Why

The advisor (`advisorModel` in Claude Code user settings) is set by hand today: `/advisor opus` left `"advisorModel": "opus"` in the live `~/.claude/settings.json`, outside chezmoi. The user wants Fable as the advisor when a **Work account** is active, and Opus when a **Personal account** is. A choice per account works only when a session launches, and autoswitch moves running sessions to another account, so the change goes by machine type instead (design.md, D1).

## What Changes

- MANAGED in `dot_claude/modify_settings.json.tmpl` gains the top-level key `advisorModel`: `"fable"` when chezmoi's `machineType` is `work`, `"opus"` for every other value, including an unset one.
- The key is a leaf, like `tui`. An apply overwrites a model picked with `/advisor` and puts the key back after `/advisor off` deleted it.
- A new test renders the template for each machine type, merges the result onto fresh and live files, and checks the value and that a second merge is byte-identical.
- The manual gets an "Advisor" entry in the Claude Code section: the value on each machine type, what an apply undoes, how to override it, and the Fable allowance limit.
- `openspec/explorations/claude-advisor-options-2026-12-03.md` records every advisor option, with sources. `GLOSSARY.md` gains **Personal accounts**.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `claude-user-preferences`: adds the advisor model, chosen by machine type.

## Impact

- **Files**: `dot_claude/modify_settings.json.tmpl`, a new `tests/claude-advisor.test.ts`, `docs/manual.html`, `GLOSSARY.md`, `openspec/explorations/claude-advisor-options-2026-12-03.md`.
- **Personal machine**: the live file already holds `"opus"`, so `chezmoi diff` shows no change.
- **Work machine**: the next apply sets `"fable"`. Sessions already running keep their old advisor until they restart.
- **Fable allowance**: Team premium seats include Fable up to 50% of the weekly limit. Past that, the work organization has usage credits off, so the advisor drops silently until the weekly reset. Nobody is charged.
- **Employer billing risk**: the work org has already consented to Fable overage. If it turns usage credits on, Fable past the allowance bills the employer.
- **Not touched**: the `claude` shim, claude-swap, and the `CLAUDE_CODE_DISABLE_ADVISOR_TOOL` variable.
