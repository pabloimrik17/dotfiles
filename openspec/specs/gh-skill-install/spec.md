# gh-skill-install Specification

## Purpose
Installs the official `gh` and `gh-stack` agent skills for Claude Code from the install script, and detects reliably the ones that are already installed.

## Requirements
### Requirement: gh agent skill install

The chezmoi install script SHALL install the official `gh` and `gh-stack` agent skills for Claude Code inside the existing gh CLI extensions confirmable group, using `gh skill install cli/cli gh --agent claude-code --scope user --force` and `gh skill install github/gh-stack gh-stack --agent claude-code --scope user --force` (the `gh skill` subcommand landed in gh 2.90, but the detection guard below needs `gh skill list`, added in 2.94 — so 2.94 is the floor for this approach).

#### Scenario: Fresh install of an agent skill

- **WHEN** chezmoi apply runs, the user confirms the gh extensions group, and the skill is not yet installed
- **THEN** the script runs `gh skill install` for that skill with `--agent claude-code --scope user --force`

#### Scenario: Install failure is non-fatal

- **WHEN** `gh skill install` fails (offline, auth expired)
- **THEN** the script records the error via the standard `error` helper and continues with the remaining groups

### Requirement: Skill detection reads structured output at user scope

Detection SHALL be structured — `gh skill list --scope user --json skillName --jq '.[].skillName'` matched exactly against the skill name — not grepping human-readable output. Detection SHALL remain restricted to user scope, since `gh skill list` defaults to both project and user scope and an unscoped check would let a project-scoped skill mask a missing user-scoped one.

#### Scenario: A project-scoped skill has the same name

- **WHEN** a project-scoped skill has the name of a user-scoped skill that is missing
- **THEN** detection SHALL still report the user-scoped skill as missing

### Requirement: Skill detection does not filter by agent

Detection SHALL NOT filter by `--agent`, even though the install side needs it to pick the destination. gh puts the skill body in `~/.agents/skills/<name>` and leaves `~/.claude/skills/<name>` as a symlink to it. `gh skill list` reports the resolved path, so these skills come back under the agent hosts `cline, universal, warp`, never `claude-code`.

#### Scenario: Detection does not filter by agent host

- **WHEN** a skill is symlinked from `~/.claude/skills` but reported under a non-Claude agent host
- **THEN** detection SHALL still match it, and the script SHALL NOT reinstall

### Requirement: Skill detection matches an installed skill on every run

Detection SHALL match an installed skill on every run. An `--agent claude-code`-filtered check never matched: the script reinstalled on every run and `gh skill install` stopped at its "already exists, overwrite?" prompt, which died on the terminal's OSC 11 reply. That error exited non-zero, so chezmoi never recorded the `run_onchange` state and `chezmoi diff` never came back clean.

#### Scenario: Agent skill already installed

- **WHEN** chezmoi apply runs and `gh skill list --scope user --json skillName` already contains the skill name
- **THEN** the script skips installation and reports it as already installed

### Requirement: A skill install never stops at a prompt

Each `gh skill install` SHALL pass `--force` as a second line of defence: if detection ever misses again, the install overwrites silently instead of blocking on a prompt that cannot be answered through chezmoi's stdio.

#### Scenario: Detection misses an installed skill

- **WHEN** detection misses a skill that is already installed
- **THEN** the install overwrites it silently instead of blocking on a prompt
