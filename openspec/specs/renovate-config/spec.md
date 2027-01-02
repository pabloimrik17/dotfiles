# renovate-config Specification

## Purpose
Defines how Renovate updates this repository's dependencies: the presets it extends, the hardening rules, the vulnerability alerts, the custom managers for pinned tools, and the CI validation of its configuration.

## Requirements

### Requirement: Renovate extends the best-practices baseline

`renovate.json` SHALL extend `config:best-practices` as its base preset and SHALL NOT extend `config:recommended` directly. Presets that `config:best-practices` does NOT enable and that the repo still requires — `:semanticCommits` and `:enableVulnerabilityAlertsWithLabel(security)` — SHALL remain in `extends`.

#### Scenario: Base preset is best-practices

- **WHEN** `renovate.json` `extends` is inspected
- **THEN** it contains `config:best-practices`
- **AND** it does NOT contain `config:recommended`

#### Scenario: Required non-bundled presets are preserved

- **WHEN** `renovate.json` `extends` is inspected
- **THEN** `:semanticCommits` and `:enableVulnerabilityAlertsWithLabel(security)` are present

### Requirement: Presets of the baseline are not listed again

Presets transitively enabled by `config:best-practices` (such as `:dependencyDashboard`) SHALL NOT be listed explicitly in `extends`, with one deliberate exception: `:maintainLockFilesWeekly` MAY be listed explicitly for cross-repo parity with the monolab migration — it is bundled by `config:best-practices` in renovate@43, so re-listing it is idempotent and validator-clean.

#### Scenario: Subsumed presets are not duplicated

- **WHEN** `renovate.json` `extends` is inspected
- **THEN** presets already enabled by `config:best-practices` are not listed again, except `:maintainLockFilesWeekly` which is kept explicit for cross-repo parity

### Requirement: Renovate enables hardening presets

`renovate.json` `extends` SHALL include the hardening presets `security:openssf-scorecard`, `docker:enableMajor`, `customManagers:githubActionsVersions`, `customManagers:dockerfileVersions`, and `:maintainLockFilesWeekly`. These presets are no-ops when their target files are absent and SHALL NOT cause validation errors. `renovate.json` SHALL NOT include `:enablePreCommit` while the repo has no `.pre-commit-config.yaml` (the preset is inert under the husky + lint-staged setup).

#### Scenario: Hardening presets are listed

- **WHEN** `renovate.json` `extends` is inspected
- **THEN** it includes `security:openssf-scorecard`, `docker:enableMajor`, `customManagers:githubActionsVersions`, `customManagers:dockerfileVersions`, and `:maintainLockFilesWeekly`

#### Scenario: enablePreCommit is omitted

- **WHEN** the repo contains no `.pre-commit-config.yaml`
- **THEN** `renovate.json` `extends` does NOT contain `:enablePreCommit`

#### Scenario: Hardening presets validate cleanly

- **WHEN** `renovate-config-validator` runs against `renovate.json`
- **THEN** it reports no errors caused by the hardening presets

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

### Requirement: CustomManager bumps the pinned validator

`renovate.json` SHALL include a regex `customManager` that matches the `bunx --package <pkg>@<ver> <cmd>` (and `-p` short form) invocation shape, so Renovate can bump the pinned `renovate` version used by the config validator. This manager SHALL be additive and SHALL NOT remove or break the existing MCP/CLI/install-script customManagers.

#### Scenario: Pinned validator version is tracked

- **WHEN** Renovate scans the workflow and lint-staged config
- **THEN** the `bunx --package renovate@<ver>` invocation is recognized as a `npm` dependency
- **AND** a newer `renovate` release produces an update PR

#### Scenario: Existing customManagers remain intact

- **WHEN** `renovate.json` `customManagers` is inspected
- **THEN** the existing managers for `opencode.json`, `.mcp.json`, CI `pnpm dlx|bunx|npx`, and the install script are still present

### Requirement: npm release-age floor is preserved

`renovate.json` SHALL retain a top-level `minimumReleaseAge` of `14 days`, override npm major/minor updates to `14 days`, and set patch updates across datasources to `3 days`. The local rules SHALL preserve the inherited null-age exemptions and PR notes for pin, replacement, and lockFileMaintenance. The security preset SHALL NOT be removed with `ignorePresets`.

#### Scenario: Top-level floor raised

- **WHEN** `renovate.json` is inspected
- **THEN** the top-level `minimumReleaseAge` is `"14 days"`

#### Scenario: npm window re-asserted

- **WHEN** an npm major or minor update is evaluated
- **THEN** a local rule matching npm and only major/minor sets the effective age to `14 days` after preset rules

#### Scenario: Patch window applies across datasources

- **WHEN** a routine patch update is evaluated
- **THEN** the local patch rule sets its release age to `3 days` without a datasource filter

#### Scenario: Preset exemptions survive

- **WHEN** an npm pin, replacement, or lockFileMaintenance update is evaluated
- **THEN** the inherited null-age exemption and PR notes remain effective
- **AND** weekly lockfile maintenance remains enabled

### Requirement: CI validates the Renovate config

A standalone, path-filtered GitHub Actions workflow (`.github/workflows/renovate-config-validator.yml`) SHALL run `renovate-config-validator` in `--strict` mode against the repo's Renovate config, invoked via `bunx` against a pinned `renovate@<ver>`. The workflow SHALL trigger only when a Renovate config file changes (a `pull_request` `paths` filter). A config validation failure SHALL fail the job.

#### Scenario: Valid config passes CI

- **WHEN** the workflow runs on a PR with a valid `renovate.json`
- **THEN** the validation step exits successfully

#### Scenario: Workflow is path-filtered

- **WHEN** a PR changes no Renovate config file
- **THEN** the validator workflow does not run

#### Scenario: Invalid config fails CI

- **WHEN** the workflow runs on a PR with a malformed `renovate.json`
- **THEN** the `renovate-config-validator --strict` step exits non-zero
- **AND** the job fails

#### Scenario: Validator version is pinned

- **WHEN** the workflow validation step is inspected
- **THEN** it invokes a fixed `renovate@<ver>` rather than a floating/unpinned version

### Requirement: OSV supplies vulnerability-fix alerts

`renovate.json` SHALL enable `osvVulnerabilityAlerts`. Security updates SHALL preserve Renovate's default age bypass and existing vulnerability PR limit overrides, without requiring Dependabot alerts to be enabled.

#### Scenario: Direct dependency has an available security fix

- **WHEN** OSV reports a supported direct dependency vulnerability with an available fix
- **THEN** Renovate is configured to propose a vulnerability-fix update
- **AND** Renovate's routine release-age window does not delay the security update

#### Scenario: Scope of protection is explicit

- **WHEN** this configuration's coverage is documented
- **THEN** it covers supported direct dependencies without claiming transitive vulnerability scanning

### Requirement: CustomManager bumps the agent-device pin

`renovate.json` SHALL include a regex `customManager` scoped to `run_onchange_install-packages.sh.tmpl` that matches the `agent-device@<version>` pin and reports it as the npm package `agent-device`. It SHALL use the default schedules and release ages, and SHALL NOT change what the existing managers match.

#### Scenario: Pin is tracked

- **WHEN** Renovate scans the install script
- **THEN** `agent-device@<version>` is extracted as npm dependency `agent-device` with that version as `currentValue`
- **AND** a newer release, once past its minimum release age, produces an update PR on the usual schedule

#### Scenario: Config stays valid

- **WHEN** `renovate-config-validator` checks `renovate.json`
- **THEN** it passes

#### Scenario: Existing install-script manager is unaffected

- **WHEN** the existing `:<pkg>@<ver>` MCP manager runs on the install script
- **THEN** it does not extract the agent-device pin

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
