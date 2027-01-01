# Spec Delta

## MODIFIED Requirements

### Requirement: Greptile skill install failures do not abort the script

A failing `skills add` for any of the three skills SHALL NOT stop the remaining install steps. The failure MUST be logged with the skill name and the group-level error counter incremented. A skill missing upstream is the exception that `skills-global-install` defines: a warning, not a counted error.

#### Scenario: One Greptile skill fails to install

- **WHEN** `skills add` for one of the three exits non-zero for a reason other than a skill missing upstream
- **THEN** the failure is logged with the skill name and the error counter is incremented by 1
- **AND** the other Greptile skills and later groups still run
