# Capability: extra-updates-command

## Purpose

Provide a single `update-extra` zsh entry point that updates the tools which are neither brew-managed, self-updating, nor repo-pinned — running each step in sequence, tolerating individual failures, and reporting per-step progress.

## Requirements

### Requirement: Single update entry point

The system SHALL provide a zsh function `update-extra`, defined in `dot_zshrc.tmpl`, available in interactive shells, that orchestrates the update commands for tools that are neither brew-managed nor self-updating nor repo-pinned. The definition SHALL be preceded by an `unalias update-extra 2>/dev/null` guard so an alias with the same name cannot break the function definition.

#### Scenario: User runs update-extra

- **WHEN** the user runs `update-extra` in an interactive zsh session
- **THEN** every configured update step executes in sequence

#### Scenario: Alias name collision

- **WHEN** a plugin defines an alias named `update-extra` before the function definition loads
- **THEN** the function definition still succeeds because the alias is removed first

### Requirement: Update step coverage

`update-extra` SHALL run exactly these steps, in this order: gh extensions, the you-should-use omz plugin, skills.sh global skills, skills.sh Claude Code links, the plannotator CLI, Catppuccin theme assets, television channels and the global fallow CLI. Each scenario below says what its step runs.

#### Scenario: gh extensions updated

- **WHEN** `update-extra` runs
- **THEN** `gh extension upgrade --all` executes

#### Scenario: you-should-use updated

- **WHEN** `update-extra` runs
- **THEN** `git -C "${ZSH_CUSTOM:-$HOME/.oh-my-zsh/custom}/plugins/you-should-use" pull --ff-only` fast-forwards the clone to upstream

#### Scenario: skills.sh globals updated

- **WHEN** `update-extra` runs
- **THEN** `npx -y skills update -g -y` executes against the global skill set

#### Scenario: skills.sh Claude Code links cleaned

- **WHEN** `update-extra` runs
- **THEN** `skills-claude-unlink` executes right after the skills.sh globals step, whether or not that step succeeded

#### Scenario: plannotator updated

- **WHEN** `update-extra` runs
- **THEN** the official installer `https://plannotator.ai/install.sh` re-runs, replacing the binary with the latest release

#### Scenario: Catppuccin themes refreshed

- **WHEN** `update-extra` runs
- **THEN** the delta, zsh-syntax-highlighting and atuin theme files are re-downloaded from the URLs `run_onchange_install-packages.sh.tmpl` uses, and no bat theme is downloaded and no bat cache is built

#### Scenario: television channels updated

- **WHEN** `update-extra` runs
- **THEN** `tv update-channels` executes

#### Scenario: fallow updated

- **WHEN** `update-extra` runs
- **THEN** `npm install -g fallow@latest` executes, updating the global CLI and its bundled `fallow-lsp`/`fallow-mcp` binaries in one step

### Requirement: Failure resilience

A failing step SHALL NOT abort the remaining steps. `update-extra` SHALL report each failure as it happens, print a final summary with succeeded/failed counts, and return non-zero if any step failed.

#### Scenario: One step fails mid-run

- **WHEN** a step in the middle of the sequence fails
- **THEN** all subsequent steps still execute, the summary lists the failed step, and the function returns non-zero

#### Scenario: All steps succeed

- **WHEN** every step succeeds
- **THEN** the summary reports all steps ok and the function returns 0

### Requirement: Per-step progress output

`update-extra` SHALL print each step's name before running it and a `✓` (success) or `✗` (failure) result after it, so the user can tell which tool produced which output.

#### Scenario: Step output labelled

- **WHEN** a step runs
- **THEN** its label is printed before its output and its ✓/✗ status after

### Requirement: Scope exclusions

`update-extra` SHALL NOT invoke `brew`, any tool's self-updater, or any update path for repo-pinned tools (Renovate-managed MCP pins, pinned installers such as nvm or tmux Catppuccin).

#### Scenario: No overlap with existing update mechanisms

- **WHEN** `update-extra` runs
- **THEN** no `brew` command executes and no repo-managed pin changes

### Requirement: Plannotator updates use the non-interactive installer

The existing Plannotator step in `update-extra` SHALL invoke the official installer with `--non-interactive` with Git available as a setup prerequisite. Plannotator SHALL remain in the manual update class with one update step. The helper SHALL propagate download and installer failures to the existing aggregate result.

#### Scenario: Normal update

- **WHEN** the Plannotator update step executes with git available
- **THEN** the downloaded official installer SHALL run with `--non-interactive`
- **AND** no second Plannotator update step SHALL run

#### Scenario: Installer fails

- **WHEN** downloading or running the Plannotator installer fails
- **THEN** the step SHALL report failure and the remaining update steps SHALL continue
- **AND** the aggregate command SHALL return nonzero as required by the existing failure-resilience contract

### Requirement: Leaked Claude Code skill links are removed

The cleanup step SHALL remove `~/.claude/skills/<name>` for each listed skill name when it is a symlink to `~/.agents/skills/<name>`, and SHALL print each removal. It SHALL NOT change anything under `~/.agents/skills` or any entry whose name is not listed.

#### Scenario: A skills update leaks a link

- **WHEN** the skills.sh globals step creates `~/.claude/skills/code-review` as a link to `~/.agents/skills/code-review`
- **THEN** after `update-extra` that link does not exist, its removal is printed, and `~/.agents/skills/code-review` is unchanged

#### Scenario: Links left by earlier updates

- **WHEN** a machine already holds such links, relative, absolute or dangling, under listed names
- **THEN** the next `update-extra` removes them without any manual step

#### Scenario: Skill meant for Claude Code

- **WHEN** a skill that the installer gives to `claude-code` is linked in `~/.claude/skills`
- **THEN** its link is kept

#### Scenario: Claude skills directory is the shared one

- **WHEN** `~/.claude/skills` resolves to `~/.agents/skills`
- **THEN** nothing is removed

#### Scenario: Removal fails

- **WHEN** a leaked link cannot be removed
- **THEN** the step reports failure and `update-extra` returns non-zero after running the remaining steps

### Requirement: The cleanup keeps what skills.sh did not link

An entry under a listed name that is not a symlink to `~/.agents/skills/<name>` SHALL be kept, and the step SHALL warn naming its path. Keeping it SHALL NOT make the step fail.

#### Scenario: User's own folder

- **WHEN** `~/.claude/skills/tdd` is a real folder
- **THEN** it is left intact, the step warns naming it, and the step succeeds

#### Scenario: Link pointing elsewhere

- **WHEN** `~/.claude/skills/tdd` is a symlink to a folder outside `~/.agents/skills`
- **THEN** the link is kept and the step warns naming it

#### Scenario: Link to a differently named shared folder

- **WHEN** `~/.claude/skills/research` is a symlink to `~/.agents/skills/my-research`
- **THEN** the link is kept and the step warns naming it

### Requirement: The cleanup list comes from the installer

The names SHALL be those of the installer's skills.sh install lines that name agents and do not include `claude-code`, using the installed name when a line renames the skill. No separate list SHALL be maintained.

#### Scenario: Current selection

- **WHEN** the helper is rendered
- **THEN** its names are the managed `mattpocock/skills` skills and `typesafe-ai`

#### Scenario: A skill is added to the installer

- **WHEN** a Matt Pocock skill is added to the installer with agents `opencode junie`
- **THEN** the next rendered helper cleans it with no other edit
