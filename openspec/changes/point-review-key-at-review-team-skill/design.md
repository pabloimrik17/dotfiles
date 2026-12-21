# Design

## Context

See proposal.md. The review instruction is stored by AoE as the session's extra arguments, so it is passed again on every launch, and the shim removes it on resume by matching `<command> <ref>`, where `<ref>` comes from the review marker.

## Goals / Non-Goals

**Goals:** swap the instruction without breaking reviews that already exist.

**Non-Goals:** rewriting the arguments AoE stored for existing sessions.

## Decisions

- **Keep `owner/repo#N` after the command name.** The skill ignores it. Dropping it would change the shim match and lose the PR from the conversation.
- **The shim matches both names.** Existing reviews carry `/review-team`; matching only the new name would resend it on resume. The old match can go once no such review remains.
- **The subject is the worktree.** `wt switch pr:N` already checks out the PR's branch, and the skill takes its base from the branch's open PR, so nothing else is passed.
- **Remove through `.chezmoiremove`, the file only.** Listing the directory would delete commands added later. The entry is relative to `$HOME`, outside the darwin-only block.

## Assumptions

- The `autonomous` plugin is installed and current wherever `F` is used, as the repository enables it unconditionally.
- A typed `/autonomous:review-team` passed as the initial instruction invokes the skill, as `/review-team` did for the command.

## Risks / Trade-offs

- [`openspec validate --strict` warns that the modified `claude-node-launch` requirement is over 500 characters] → The main spec already has that warning; the block is kept whole rather than split in this change.
- [A review registered with the old name but never launched would send the removed command on its first launch] → Registration is followed at once by the first launch, so this needs a failed start before the upgrade; removing that AoE session and pressing `F` again registers it anew.
