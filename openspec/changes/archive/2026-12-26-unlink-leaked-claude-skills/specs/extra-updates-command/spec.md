# Spec Delta

## ADDED Requirements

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

## MODIFIED Requirements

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
