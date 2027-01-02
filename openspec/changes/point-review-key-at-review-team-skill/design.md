# Design

## Context

See proposal.md. The review instruction is stored by AoE as the session's extra arguments, so it is passed again on every launch, and the shim removes it on resume by matching `<command> <ref>`, where `<ref>` comes from the review marker.

## Goals / Non-Goals

**Goals:** swap the instruction, and resume stopped reviews without ever repeating one that already exists.

**Non-Goals:** rewriting the arguments AoE stored for existing sessions, and resuming reviews registered before this change.

## Decisions

- **Keep `owner/repo#N` after the command name.** The skill ignores it. Dropping it would change the shim match and lose the PR from the conversation.
- **The command is `PATH='<shims>:<PATH>' claude`, with one quoted argument.** AoE 1.26 records a conversation only when the command's program is `claude` itself and it has at most one positional argument. The shim's own path, or two words, leave nothing to resume. Rejected: `session.agent_execution_as` with `session.agent_config_dir`, which would apply to every Claude session.
- **Reviews registered before this change are refused.** AoE has no conversation for them and its CLI cannot change their arguments. Finding the conversation by its transcript worked, but the shim would have to add `--resume`, for reviews that may not exist.
- **The shim matches both names.** Existing reviews carry `/review-team`; the match recognises them, so a started one is never launched afresh. It can go once no such review remains.
- **The subject is the worktree.** `wt switch pr:N` already checks out the PR's branch, and the skill takes its base from the branch's open PR, so nothing else is passed.
- **Remove through `.chezmoiremove`, the file only.** Listing the directory would delete commands added later. The entry is relative to `$HOME`, outside the darwin-only block.

## Assumptions

- The `autonomous` plugin is installed and current wherever `F` is used, as the repository enables it unconditionally.
- A typed `/autonomous:review-team` passed as the initial instruction invokes the skill, as `/review-team` did for the command.

## Risks / Trade-offs

- [`openspec validate --strict` warns that the modified `claude-node-launch` requirement is over 500 characters] → The main spec already has that warning; the block is kept whole rather than split in this change.
- [A review registered with the old name but never launched would send the removed command on its first launch] → Registration is followed at once by the first launch, so this needs a failed start before the upgrade; removing that AoE session and pressing `F` again registers it anew.
