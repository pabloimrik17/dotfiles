# Proposal

## Why

The gh-dash `F` key still starts reviews with the user command `/review-team`, which the autonomous plugin's `autonomous:review-team` skill (DOT-163) replaces. The command runs a fixed team that includes `/verify`, which a model cannot invoke.

Task: linear:DOT-165.

## What Changes

- `ghd-aoe` registers a review with `--extra-args "'/autonomous:review-team owner/repo#N'"`, quoted so that claude gets one argument, and with `PATH='<shims>:<PATH>' claude` as its command, so that AoE records the conversation and can resume it. The skill reviews the worktree's `HEAD` and takes no argument; the reference stays so the conversation records the PR and the shim match is unchanged.
- The claude shim, on an explicit `--resume` of a managed review, strips `/autonomous:review-team <ref>` and the old `/review-team <ref>`, as one argument or two. It refuses to launch a started review afresh.
- A review registered before this change does not resume: AoE recorded no conversation for it. `F` refuses it and sends nothing; removing its AoE session and pressing `F` starts a new review.
- **BREAKING**: the `/review-team` user command is removed. `dot_claude/commands/review-team.md` is deleted and `.claude/commands/review-team.md` (the file only) is added to `.chezmoiremove`.
- The `F` row of `docs/manual.html` follows.

Non-goals: the review team itself (DOT-163), the code review stage (DOT-164), archived changes and `openspec/explorations/`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `gh-dash-keybindings`: `F` starts the plugin's review team, the spec stops naming the old reviewers, and the old command is removed.
- `ghd-aoe-sessions`: a new review starts with the new instruction; a review registered before this change is refused, never started afresh.
- `claude-node-launch`: the shim strips both command names on explicit resume.

## Impact

`dot_local/lib/ghd-aoe.ts`, `dot_local/bin/shims/executable_claude`, `.chezmoiremove`, `dot_claude/commands/review-team.md`, `tests/ghd-aoe.test.ts`, `tests/claude-node-launch.test.ts`, `docs/manual.html`. The `F` key now depends on the `autonomous@daily-agentic-task-force` plugin, which `dot_claude/modify_settings.json.tmpl` already enables on every machine.
