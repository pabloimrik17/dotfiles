# Proposal

## Why

Granola (https://www.granola.ai/), an AI meeting-notes app, is wanted for work meetings. The dotfiles
repo does not install it, and nothing records which of its features, integrations and agent access to
adopt. It must never reach a personal machine. Task: beads:agentic-task-fu2q.

## What Changes

- Add the Homebrew cask `granola` as an `AI` row of `ALL_CASKS`, rendered only when
  `machineType` is `work`, next to `libreoffice`. It gets no `BREW_VERSIONS` row: it is a GUI cask
  with `auto_updates true`, outside the freeze rule.
- Register Granola's official remote MCP server for Claude Code on work machines only: name
  `granola`, transport http, `https://mcp.granola.ai/mcp`, `--scope user`. OAuth on first use, no
  stored credential. It is the first MCP server gated on machine type, so the MCP server count
  becomes per machine type: 17 on personal, 18 on work.
- On work machines only, add `permissions.ask` rules for the six write tools Granola's MCP exposes
  on every plan, Basic included, so auto mode prompts before they run.
- Print a work-only Granola line in the install script's "Manual Installation Required" section:
  authenticate through `/mcp`, and the in-app steps (model-training opt-out on, automatic consent
  message on, calendar as the only integration).
- Document Granola as work-only in `docs/manual.html` and `README.md`, with the same in-app steps
  and the adoption choices: Basic plan, macOS desktop app only, personal features only, calendar only.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `gui-app-install`: the work render's core cask set adds `granola`; Granola is not frozen.
- `mcp-global-config`: a work-only `granola` server; the server count and the "no conditionals"
  rule become per machine type; Granola's all-plan write tools ask on work; Granola stays out of
  Codex, OpenCode and Junie.

## Impact

- **Files**: `run_onchange_install-packages.sh.tmpl`, `dot_claude/modify_settings.json.tmpl`,
  `tests/install-script.test.ts`, `tests/ibkr-mcp.test.ts` (its 17-server count),
  `tests/support/rendered-mcp-servers.ts` (new), `tests/granola-permissions.test.ts` (new),
  `docs/manual.html`, `README.md`.
- **Personal machine**: no change in the rendered script.
- **Work machine**: the next apply offers Granola in the GUI-app picker and registers `granola` in
  `~/.claude.json`. Nothing is sent to Granola until the user signs in.
- **Privacy**: Granola streams audio to US transcription subprocessors and stores notes in the US,
  with no EU residency. Using it on work meetings waits for company approval, a human step outside
  the repo.
- **Not touched**: Codex, OpenCode and Junie MCP config.
