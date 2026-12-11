# Tasks

## 1. Decision record

- [ ] 1.1 Check that `docs/adr/0001-agent-device-as-the-device-controller.md` records agent-device as the default Device controller, gives Maestro and the Maestro MCP their roles, and lists Argent and agent-sim as rejected options with reasons. Verify by reading the file against the task's acceptance criteria.
- [ ] 1.2 Check that `GLOSSARY.md` defines Device controller and Device lease under "Mobile apps", with _Avoid_ lines and no implementation details (no tool names or commands). Verify by reading the section.

## 2. Tracker state

- [ ] 2.1 Verify with `bd show agentic-task-ds88` and `bd comments agentic-task-ds88` that agent-sim is deferred to 2027-02-11, has a comment giving the reason, and does not depend on agentic-task-jspl.
- [ ] 2.2 Verify with `bd show agentic-task-4mzb` and `bd comments agentic-task-4mzb` that the Maestro MCP task depends on agentic-task-sl6l, not on agentic-task-jspl, and has a comment giving the reason.
- [ ] 2.3 Verify with `bd show agentic-task-dmc7` and `bd comments agentic-task-dmc7` that the Argent task does not depend on agentic-task-jspl and that a comment states the narrowed trial.
- [ ] 2.4 Verify with `bd comments agentic-task-q2gj` that simlock's task has a comment on agent-device's device claims.

## 3. Integration check

- [ ] 3.1 Run `openspec validate record-device-controller-choice --strict` and confirm that it passes and that the pull request changes only the ADR, `GLOSSARY.md` and this change's files.

## Workflow follow-up

- Archive the change after the pull request is reviewed and merged.
