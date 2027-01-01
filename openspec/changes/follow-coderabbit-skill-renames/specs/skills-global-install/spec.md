# Spec Delta

## MODIFIED Requirements

### Requirement: Global agent skills are installed individually via run_once script

The install script (`run_once_install-packages.sh.tmpl`) SHALL include a dedicated group that installs individual global agent skills using `npx -y skills add <repo> --skill <name> -g -y`. The group MUST prompt for confirmation before installing. The group MUST check that `npx` is available before attempting installation.

#### Scenario: First run on clean machine with npx available

- **WHEN** `chezmoi apply` runs the install script, `npx` is available, and the user confirms the agent skills group
- **THEN** all ten skills are installed individually:
    - `vercel-labs/skills` → find-skills
    - `vercel-labs/agent-skills` → vercel-react-best-practices
    - `vercel-labs/agent-skills` → web-design-guidelines
    - `vercel-labs/agent-skills` → vercel-composition-patterns
    - `anthropics/skills` → frontend-design
    - `anthropics/skills` → skill-creator
    - `anthropics/skills` → pdf
    - `anthropics/skills` → pptx
    - `anthropics/skills` → docx
    - `anthropics/skills` → xlsx

#### Scenario: npx not available

- **WHEN** `npx` is not found on the system
- **THEN** the group is skipped with a warning message and the script continues to the next group

#### Scenario: User declines

- **WHEN** the user declines the confirmation prompt for agent skills
- **THEN** no skills are installed and the script continues to the next group

#### Scenario: Individual skill install fails

- **WHEN** one of the `npx skills add` commands fails for a reason other than a skill missing upstream (e.g., network error, repository unavailable or inaccessible)
- **THEN** the error is logged, the error counter is incremented, the script continues with the remaining skills, and it exits 1 at the end

### Requirement: Already-installed skills are skipped

The install group SHALL query `npx -y skills list -g --json` before installing and SHALL skip any skill whose name already appears in the JSON output, unless another requirement asks for that skill to be reconciled.

#### Scenario: All skills already installed

- **WHEN** all ten skills are already present in `npx skills list -g --json` output
- **THEN** each skill is reported as already installed and no `skills add` commands are executed

#### Scenario: Partial installation

- **WHEN** some skills are installed and others are not
- **THEN** only the missing skills are installed; already-present skills are skipped with an info message

#### Scenario: Listed skill from the wrong upstream path

- **WHEN** `coderabbit-review` is listed but came from another path of its repository, as `coderabbit-skills` defines
- **THEN** it is installed again instead of skipped

## ADDED Requirements

### Requirement: A skill missing upstream does not fail the script

When `skills add` fails because its source has no skill of the requested name, the installer SHALL print a warning that names the skill and its source, SHALL NOT increment the error counter, and SHALL continue. Only this failure of a skill install SHALL be exempt. Before it ends, the script SHALL name every such skill again in its final summary, also when it exits 1 for another reason.

#### Scenario: Only failure of the run

- **WHEN** one `skills add` fails with `SKILLS_NO_MATCHING_SKILLS` and nothing else fails
- **THEN** a warning names the skill and its source, and the remaining skills are still processed
- **AND** the final summary names it again and the script exits 0, so chezmoi runs the later scripts

#### Scenario: Several skills missing

- **WHEN** two skills are missing upstream
- **THEN** the final summary names both

#### Scenario: Together with a counted error

- **WHEN** one skill is missing upstream and another step fails
- **THEN** the error count leaves the missing skill out
- **AND** the script names the missing skill in its final summary and exits 1

#### Scenario: Other skill failures

- **WHEN** `skills add` fails without `SKILLS_NO_MATCHING_SKILLS`, such as a failed clone or an inaccessible repository
- **THEN** the failure is a counted error and the script exits 1

#### Scenario: Failed removal

- **WHEN** a `skills remove` run by the installer fails, even with `SKILLS_NO_MATCHING_SKILLS`
- **THEN** the failure is a counted error

#### Scenario: No skill missing

- **WHEN** no skill is missing upstream
- **THEN** the final summary says nothing about missing skills
