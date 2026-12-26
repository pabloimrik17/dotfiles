# Design

## Context

See proposal.md - Why. Constraints:

- The skills CLI records no agents for a global skill, so `update` cannot know that Claude Code was excluded. Checked on 2026-12-24 in temporary HOMEs: 1.11.0 and 1.12.2 both create a Claude link for an updated skill whose folder under `~/.agents/skills` is missing. The link is relative (`../../.agents/skills/<name>`).
- The installer (`run_onchange_install-packages.sh.tmpl`) names each skills.sh skill on an `install_skill <repo> <name> [agents] [installed name]` line. Today 25 lines name agents without `claude-code`.
- `update-extra` is a zsh function in `dot_zshrc.tmpl`. Its steps go through `_update_extra_step`, which reports a failure and continues.

## Goals / Non-Goals

**Goals:** remove leaked links after every skills update, with one list and without ever deleting a user's own files.

**Non-Goals:** cleanup in `chezmoi apply`; pinning the skills CLI; CodeRabbit's upstream renames; skills installed without `--agent` or with `claude-code`.

## Decisions

### 1. A templated `~/.local/bin` helper

`dot_local/bin/executable_skills-claude-unlink.tmpl`, a bash script, called by a new step `"skills.sh Claude links"` right after `"skills.sh globals"`. Tests can run it without zsh, as with `brew-sync-frozen`. A zsh function was rejected for that reason.

### 2. The list is read from the installer at render time

The template takes `include "run_onchange_install-packages.sh.tmpl"` (the raw source), matches the `install_skill` lines with `regexFindAll`, and keeps those whose agents argument is non-empty and lacks `claude-code`. The installed name is the fourth argument when present, else the second. An empty or absent agents argument means every agent, so such a line is not listed.

Alternatives: moving the names to `.chezmoitemplates/` changes the installer's structure, re-runs it on every machine, and fits the conditional `code-review` line badly. Reading the installer at run time needs the source directory and chezmoi.

A test compares the rendered list with the `skills add` calls the installer harness logs without `claude-code`, so a line the pattern misses fails CI.

### 3. What counts as a link into `~/.agents/skills`

For each name, only a symlink (`-L`) is a candidate. Its target is read with `readlink`; a relative target is taken from the physical directory of `~/.claude/skills`. It is removed when the target's last component is the name, which is how skills.sh links a skill, and its parent is `~/.agents/skills`: compared as physical paths when the directory exists, textually when it does not, after resolving any symlink that a `..` follows. So relative, absolute and dangling links are all covered.

If `~/.claude/skills` itself resolves to `~/.agents/skills`, the helper removes nothing: deleting there would take the skill from the other agents.

### 4. Not `skills remove --agent claude-code`

In a test with 1.11.0 it deleted a user's real folder of the same name and unlinked foreign links.

### 5. Output and exit status

One line per removed link. A real folder, a file, or a link elsewhere under a listed name is kept with a warning that names its path; that is exit 0, because nothing failed. A removal that fails exits non-zero, so `update-extra` counts the step as failed. The step runs whether or not the skills step succeeded.

### 6. No skills CLI setting instead

The task's definition says `agents.exclude` is ignored by `update`. That held on 1.11.0. In a test with 1.12.2 `update` honours it, but it still makes `add --agent claude-code` fail, which blocks the skills meant for Claude Code, and it leaves earlier links in place. `agents.default` still does not stop the link. The decision to clean up in `update-extra` stands.

### 7. The step list requirement is shortened

The `extra-updates-command` spec already fails `openspec validate --strict` on `main`: the "Update step coverage" description is over 500 characters. The task requires strict validation to pass, so the delta keeps the exact list and order in the description and moves each command into its scenario. No behaviour is dropped.

## Assumptions

Made without a human (the task is AFK):

1. The helper's name and step label are free to choose.
2. A kept folder or foreign link does not fail the step.
3. Only `~/.claude/skills` is cleaned, as the definition says, not the skills directory of another `CLAUDE_CONFIG_DIR`.
4. The installer's `code-review` warning stays as it is.
5. The user's wish to see the list before a real removal binds the agent stages: none of them runs the helper or `update-extra` against the real HOME, and the list is shown to the user in the task. No confirmation prompt is added, since the definition asks for no manual step.
6. "`openspec validate --strict` passes" covers this change and the two specs it touches, so decision 7 fixes the warning already on `main`.

Made during implementation:

7. The helper writes removals to stdout and warnings to stderr. Without a `~/.claude/skills` it
   prints nothing and succeeds; one that exists but cannot be entered makes it fail.
8. The review team check is proven in a temporary HOME: its `plan` skips `code-review` as shadowed
   with a leaked link and lists it again after the helper. The real HOME proves nothing alone, because
   its `code-review` link had already been removed by hand.

## Risks / Trade-offs

- [The installer's line shape changes and the list shrinks silently] → the comparison test of decision 2.
- [A user links their own skill from `~/.agents/skills` into Claude Code under a listed name] → it is kept when its folder has another name; a folder of the same name cannot be told from a leaked link, so it is removed and printed.
- [A listed name holds another source's skill, such as CodeRabbit's `code-review` when its rename fails at install] → it is removed. Accepted by the user on 2026-12-25.
- [A shell opened before `chezmoi apply` still has the old function] → the step appears in the next shell.

## Migration Plan

`chezmoi apply` installs the helper and the new function; the next `update-extra` cleans the machine. Rollback is a revert: removed links are redundant, and `skills add <repo> --skill <name> -g --agent claude-code` recreates one.
