## REMOVED Requirements

### Requirement: AoE session-status hooks are present in the managed settings

**Reason**: The managed set copied the commands aoe 1.14.0 writes. aoe 1.26 writes different ones and rewrites any group it owns on session launch, so a copy in the template is reimposed by every `chezmoi apply` and overwritten again by AoE. AoE becomes the only owner of its hook groups (see "AoE owns its Claude Code hooks").

**Migration**: None by hand. After the change, `chezmoi apply` leaves the live AoE groups as they are; aoe 1.26 replaces the 1.14 ones the next time it launches a session.

### Requirement: AoE status hooks self-gate on $AOE_INSTANCE_ID

**Reason**: It constrained commands the template no longer carries. The guard is a property of the commands AoE generates.

**Migration**: None.

## ADDED Requirements

### Requirement: AoE owns its Claude Code hooks

The chezmoi-managed Claude Code settings SHALL NOT contain any Agent of Empires hook group. AoE installs and updates its own groups in `~/.claude/settings.json` when it launches a session, and `chezmoi apply` SHALL leave them as it finds them.

#### Scenario: The managed settings carry no AoE hook

- **WHEN** the settings are materialized by chezmoi from an empty live file
- **THEN** no hook command in the result contains `aoe-hooks`

#### Scenario: Re-apply after AoE writes is quiet

- **WHEN** AoE has installed its hooks into the live settings and `chezmoi diff` runs
- **THEN** no difference SHALL be reported in the AoE hook groups

#### Scenario: AoE's update survives an apply

- **GIVEN** aoe has rewritten its hook groups in the live settings after an upgrade
- **WHEN** `chezmoi apply` runs
- **THEN** the live AoE hook groups are byte-identical to what aoe wrote
