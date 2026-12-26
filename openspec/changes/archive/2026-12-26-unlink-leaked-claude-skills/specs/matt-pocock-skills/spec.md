# Spec Delta

## MODIFIED Requirements

### Requirement: Standalone skills target only OpenCode and Junie

Every managed `mattpocock/skills` standalone installation SHALL explicitly target the skills.sh agents `opencode` and `junie` and SHALL NOT target `claude-code`.

#### Scenario: Fresh standalone installation

- **WHEN** a selected Matt Pocock standalone skill is installed by the managed package installer
- **THEN** its global registry record exposes it to OpenCode and Junie
- **AND** the managed operation does not expose it as a Claude Code standalone skill

#### Scenario: Existing unmanaged Claude Code exposure

- **WHEN** verification finds a selected Matt Pocock standalone skill already exposed to Claude Code outside the managed configuration
- **THEN** verification reports the stale exposure without deleting it automatically
- **AND** the next `update-extra` run removes it when it is a symlink to `~/.agents/skills/<name>`, as `extra-updates-command` defines

### Requirement: Standalone skills use the existing global update path

The managed Matt Pocock standalone skills SHALL remain registered with skills.sh so the existing global `skills update` operation can refresh them without a Matt-specific update step.

#### Scenario: Global skills update runs

- **WHEN** the existing `update-extra` skills.sh globals step runs
- **THEN** the selected Matt Pocock standalone skills are eligible for refresh through their skills.sh registry records

#### Scenario: Update configuration is inspected

- **WHEN** this capability is implemented
- **THEN** no additional Matt-specific `update-extra` update step or Renovate version pin is added
- **AND** the Claude Code link cleanup, which covers every skill the installer keeps out of Claude Code, is not such a step
