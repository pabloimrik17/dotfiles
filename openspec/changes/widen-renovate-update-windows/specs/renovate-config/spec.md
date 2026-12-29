# Spec Delta

## MODIFIED Requirements

### Requirement: Vulnerability PRs bypass global throttling

`renovate.json` SHALL define a `vulnerabilityAlerts` object that sets `prHourlyLimit`, `prConcurrentLimit` and `branchConcurrentLimit` to `0`, so security PRs and branches are not limited by the repo-wide caps.

#### Scenario: vulnerabilityAlerts overrides limits

- **WHEN** `renovate.json` is inspected
- **THEN** `vulnerabilityAlerts.prHourlyLimit` equals `0`
- **AND** `vulnerabilityAlerts.prConcurrentLimit` equals `0`
- **AND** `vulnerabilityAlerts.branchConcurrentLimit` equals `0`

#### Scenario: Routine limits are unchanged

- **WHEN** `renovate.json` top-level config is inspected
- **THEN** the security overrides leave the global `prHourlyLimit`, `prConcurrentLimit` and `branchConcurrentLimit` at their routine-update values

## ADDED Requirements

### Requirement: Routine updates have bounded PR and branch limits

`renovate.json` SHALL set `prConcurrentLimit` to `10`, `prHourlyLimit` to `2` and `branchConcurrentLimit` to `20`, so that a branch without a PR does not use up one of the PR slots.

#### Scenario: Top-level limits are explicit

- **WHEN** `renovate.json` top-level config is inspected
- **THEN** `prConcurrentLimit` equals `10`
- **AND** `prHourlyLimit` equals `2`
- **AND** `branchConcurrentLimit` equals `20`

### Requirement: Routine updates open in separate week-long windows

`renovate.json` SHALL schedule patch, minor and major updates in separate weeks of the month, in the `Europe/Madrid` time zone. Lockfile maintenance SHALL keep the weekly schedule of `:maintainLockFilesWeekly`.

#### Scenario: Patch window

- **WHEN** a routine patch update is evaluated
- **THEN** its schedule is `* * 1-7 * *`, days 1 to 7 of every month

#### Scenario: Minor window

- **WHEN** a routine minor update is evaluated
- **THEN** its schedule is `* * 8-14 */2 *`, days 8 to 14 of every second month from January

#### Scenario: Major window

- **WHEN** a routine major update is evaluated
- **THEN** its schedule is `* * 15-21 */3 *`, days 15 to 21 of every third month from January
