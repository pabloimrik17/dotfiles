# Spec Delta

## ADDED Requirements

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
