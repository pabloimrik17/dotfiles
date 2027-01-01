# Spec Delta

## MODIFIED Requirements

### Requirement: Slidev install failures do not abort the script

A failure of the Slidev `skills add` invocation SHALL NOT stop execution of the remaining install steps. The error MUST be logged, the group-level error counter MUST be incremented, and subsequent skills and groups MUST continue. A skill missing upstream is the exception that `skills-global-install` defines: a warning, not a counted error.

#### Scenario: Slidev install fails mid-run

- **WHEN** the `npx -y skills add slidevjs/slidev --skill slidev -g -y` command exits non-zero for a reason other than a skill missing upstream
- **THEN** the failure is logged with the skill name
- **AND** the group-level error counter is incremented by 1
- **AND** the script continues with the next skill in the group and with later groups
