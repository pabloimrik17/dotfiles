# Proposal

## Why

The `npx -y skills update -g -y` step of `update-extra` links skills.sh skills into `~/.claude/skills`, although the installer keeps them out of Claude Code. A leaked `code-review` link shadows the built-in `/code-review` (linear:DOT-265), and the other leaked links duplicate plugin skills under flat names. Nothing removes them.

## What Changes

- `update-extra` gains a cleanup step right after the skills.sh step. It runs a new `~/.local/bin` helper that removes the leaked links.
- The helper takes its names from the installer's skills.sh lines that exclude `claude-code`. There is no second list.
- It removes `~/.claude/skills/<name>` only when that is a symlink to `~/.agents/skills/<name>`. Anything else under a listed name is kept with a warning. It prints what it removes.
- A test runs the skills steps of `update-extra` in a temporary HOME, with a stubbed skills CLI that creates the links.
- The README, the manual and the sync-agent-config parity row follow.

Not changed: `chezmoi apply` and the installer's behaviour, the skills CLI version (unpinned), and skills meant for Claude Code.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `extra-updates-command`: the step list gains the cleanup step, and new requirements describe what it removes and keeps.
- `matt-pocock-skills`: a leaked Claude Code link is now removed by `update-extra`; the cleanup is not a Matt-specific update step.

## Impact

- **Files**: `dot_zshrc.tmpl`, a new `dot_local/bin/executable_skills-claude-unlink.tmpl`, `tests/fixtures/skills-npx-stub.sh`, a new test file, `README.md`, `docs/manual.html`, `.agents/skills/sync-agent-config/parity.md`.
- **Machines**: the first `update-extra` run in a new shell after `chezmoi apply` removes the existing links, with no manual step.
- **Other agents**: OpenCode, Junie and Codex keep their skills. Claude Code keeps them through `mattpocock-skills:*` and `typesafe:typesafe-ai`.
