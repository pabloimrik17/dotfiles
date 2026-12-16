# Proposal

## Why

Four tasks would each trial a different Device controller for coding agents: agent-device (agentic-task-nona), Argent (agentic-task-dmc7), the Maestro MCP (agentic-task-4mzb) and agent-sim (agentic-task-ds88). Without one shared choice, their grills repeat the same comparison and dotfiles could install overlapping tools. The grill of agentic-task-jspl settled the choice; this change records it.

## What Changes

- Add `docs/adr/0001-agent-device-as-the-device-controller.md`, the repo's first ADR: agent-device is the default Device controller, installed on both machine types. Maestro is the per-project format for E2E flows kept in a repo, and the Maestro MCP only helps agents write them. Argent is rejected as a default and trialled only for agent-device's gaps, without a dotfiles install. agent-sim is deferred.
- Add a "Mobile apps" section to `GLOSSARY.md` defining **Device controller** and **Device lease**.
- No install, script or configuration changes. Both files were written during the grill and are already on this branch.
- Tracker edits on agentic-task-ds88, agentic-task-4mzb, agentic-task-dmc7 and agentic-task-q2gj were applied at the close of the grill. This change only verifies them.

## Capabilities

### New Capabilities

None. The change records a decision and adds glossary terms. No spec-level behaviour changes, so the change sets `skip_specs: true`.

### Modified Capabilities

None.

## Impact

- Docs only: `docs/adr/` (new directory) and `GLOSSARY.md`.
- Out of scope: running any trial, changing how dotfiles installs agent-device (agentic-task-nona), simlock (agentic-task-q2gj), the host Simulator setup (agentic-task-r4dv), and adding Maestro to any repo.
