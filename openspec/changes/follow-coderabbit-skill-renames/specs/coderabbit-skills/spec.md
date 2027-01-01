# Spec Delta

## RENAMED Requirements

- FROM: `### Requirement: autofix skill installed globally`
- TO: `### Requirement: coderabbit-autofix skill installed globally`

## MODIFIED Requirements

### Requirement: CodeRabbit review skill installed as coderabbit-review

The install script SHALL install the `coderabbit-review` skill from `coderabbitai/skills` globally via `skills.sh` in Group 9 by its upstream name, without `--rename`, so that no CodeRabbit skill takes the flat name `code-review` and Claude Code's built-in `/code-review` stays reachable.

#### Scenario: Skill not yet installed

- **WHEN** the user confirms agent skills installation and `coderabbit-review` is not in the installed skills list
- **THEN** the installer SHALL run `npx -y skills add coderabbitai/skills --skill coderabbit-review -g -y`
- **AND** the skills.sh lock records `skills/coderabbit-review/SKILL.md` as its path

#### Scenario: Skill already installed

- **WHEN** the user confirms agent skills installation and the standalone `coderabbit-review` is already in the installed skills list
- **THEN** the installer SHALL skip installation and report it as already installed

#### Scenario: Non-macOS instructions

- **WHEN** the install script renders its non-macOS manual instructions
- **THEN** the agent-skills list contains `npx -y skills add coderabbitai/skills --skill coderabbit-review -g -y`
- **AND** no line installs `code-review` from `coderabbitai/skills`, renamed or not

### Requirement: coderabbit-autofix skill installed globally

The install script SHALL install the `coderabbit-autofix` skill from `coderabbitai/skills` globally via `skills.sh` in Group 9.

#### Scenario: Skill not yet installed

- **WHEN** the user confirms agent skills installation and `coderabbit-autofix` is not in the installed skills list
- **THEN** the installer SHALL run `npx -y skills add coderabbitai/skills --skill coderabbit-autofix -g -y`

#### Scenario: Skill already installed

- **WHEN** the user confirms agent skills installation and `coderabbit-autofix` is already in the installed skills list
- **THEN** the installer SHALL skip installation and report it as already installed

#### Scenario: Non-macOS instructions

- **WHEN** the install script renders its non-macOS manual instructions
- **THEN** the agent-skills list contains `npx -y skills add coderabbitai/skills --skill coderabbit-autofix -g -y`
- **AND** no line asks for `autofix`

### Requirement: Old code-review skill removed from existing machines

After the `coderabbit-review` step, the installer SHALL run `npx -y skills remove code-review -g -y` when the installed skills list holds a `code-review` entry whose source is `coderabbitai/skills` and that is not renamed. It SHALL leave a `code-review` from any other source alone. It SHALL keep the old copy unless the list holds `coderabbit-review` from `coderabbitai/skills` with a status other than `missing`.

#### Scenario: Old copy after the replacement is installed

- **WHEN** `coderabbit-review` is installed from `coderabbitai/skills` and the skills list holds `code-review` from `coderabbitai/skills` with no `renamedFrom`
- **THEN** the installer removes `code-review` from every agent
- **AND** `~/.claude/skills/code-review` no longer exists

#### Scenario: Replacement install failed

- **WHEN** `coderabbit-review` is not installed, installing it fails, and the old `code-review` from `coderabbitai/skills` is installed
- **THEN** the old `code-review` stays installed

#### Scenario: Replacement listed as missing

- **WHEN** the skills list holds `coderabbit-review` with status `missing` and the old `code-review` from `coderabbitai/skills`
- **THEN** the installer installs `coderabbit-review` again
- **AND** it removes the old `code-review` only if that install succeeded

#### Scenario: coderabbit-review from another source

- **WHEN** the skills list holds a `coderabbit-review` whose source is not `coderabbitai/skills`, and the old `code-review` from `coderabbitai/skills`
- **THEN** the old `code-review` stays installed

#### Scenario: code-review from another source

- **WHEN** the skills list holds `code-review` whose source is not `coderabbitai/skills`
- **THEN** the installer does not remove it

#### Scenario: Nothing to remove

- **WHEN** the skills list holds no `code-review` from `coderabbitai/skills`
- **THEN** no `skills remove code-review` command runs

## ADDED Requirements

### Requirement: A coderabbit-review from another upstream path is replaced

The installer SHALL install `coderabbit-review` again when the skills.sh global lock file records it from `coderabbitai/skills` with a path other than `skills/coderabbit-review/SKILL.md`. It SHALL NOT reinstall one from another source. When it cannot read that record for a listed `coderabbit-review`, it SHALL warn and keep the installed copy.

#### Scenario: Installed from the MCP package

- **WHEN** the lock records `coderabbit-review` from `coderabbitai/skills` at `packaging/mcp/skills/code-review/SKILL.md`, whether or not the skills list says it was renamed
- **THEN** the installer runs `npx -y skills add coderabbitai/skills --skill coderabbit-review -g -y`
- **AND** the lock then records `skills/coderabbit-review/SKILL.md`

#### Scenario: Installed from the path used before the upstream rename

- **WHEN** the lock records `coderabbit-review` from `coderabbitai/skills` at the old `code-review` path
- **THEN** the installer replaces it in the same way

#### Scenario: Second run

- **WHEN** the installer runs again after a successful replacement
- **THEN** it reports `coderabbit-review` as already installed and runs no `skills add` for it

#### Scenario: Replacement fails

- **WHEN** the reinstall of `coderabbit-review` fails
- **THEN** the failure is reported and the installed copy stays

#### Scenario: coderabbit-review from another source

- **WHEN** the lock records `coderabbit-review` from a source other than `coderabbitai/skills`
- **THEN** the installer does not reinstall it

#### Scenario: Lock record unavailable

- **WHEN** `coderabbit-review` is in the skills list, and the lock file is absent or invalid, has no entry for it, or `jq` is not available
- **THEN** the installer warns that it cannot check where the skill came from and does not reinstall it

### Requirement: Old autofix skill removed from existing machines

After the `coderabbit-autofix` step, the installer SHALL run `npx -y skills remove autofix -g -y` when the installed skills list holds an `autofix` whose source is `coderabbitai/skills` and a `coderabbit-autofix` from `coderabbitai/skills` with a status other than `missing`. Otherwise it SHALL keep `autofix`.

#### Scenario: Old copy after the replacement is installed

- **WHEN** the list holds `autofix` from `coderabbitai/skills` and the installer installs `coderabbit-autofix`
- **THEN** the same run leaves `coderabbit-autofix` installed and no `autofix`, in the list or under `~/.claude/skills`

#### Scenario: Replacement install failed

- **WHEN** installing `coderabbit-autofix` fails, for any reason, and `autofix` from `coderabbitai/skills` is installed
- **THEN** `autofix` stays installed

#### Scenario: autofix from another source

- **WHEN** the list holds `autofix` whose source is not `coderabbitai/skills`
- **THEN** the installer does not remove it

#### Scenario: Source cannot be checked

- **WHEN** `jq` is not available and the list names `autofix`
- **THEN** the installer warns and does not remove it
