## REMOVED Requirements

### Requirement: Foreign hook groups survive the merge

**Reason**: The merge replaced AoE-owned groups with managed copies and appended them after the foreign ones. The managed settings no longer hold hook groups, so there is nothing to replace or append. Replaced by "Live hook groups pass through the merge".

**Migration**: None: live groups stay where they are.

## ADDED Requirements

### Requirement: Live hook groups pass through the merge

The merge SHALL NOT add, replace, reorder or remove any group of a `hooks.<Event>` array: Rex's, AoE's and any other writer's groups pass through as the live file holds them. The deletion of `hooks.PreCompact` that the merge already performs is unchanged.

#### Scenario: Rex and AoE groups survive an apply

- **WHEN** the live `hooks.SessionStart` holds a Rex group and an AoE group
- **AND** `chezmoi apply` runs
- **THEN** `hooks.SessionStart` holds both groups, unchanged and in the same order

#### Scenario: An AoE group of any version is kept

- **WHEN** a live group's commands all end in `0 # aoe-hooks`, whatever text precedes the trailer
- **AND** `chezmoi apply` runs
- **THEN** that group survives unchanged

#### Scenario: A fresh file gets no hook groups

- **WHEN** no live file exists
- **AND** `chezmoi apply` runs
- **THEN** the result has no AoE hook group

#### Scenario: Repeat merge is byte-identical

- **WHEN** the merge output is fed back as the live file
- **THEN** the second merge produces the same bytes
