## ADDED Requirements

### Requirement: Advisor model follows the machine type

The managed key set in `dot_claude/modify_settings.json.tmpl` SHALL include the top-level `advisorModel`. Its value SHALL be `"fable"` when chezmoi's `machineType` is `work`, and `"opus"` for any other value, including an unset one. Both values SHALL be family aliases, never full model IDs. An apply SHALL enforce the value over one saved by `/advisor`, and SHALL restore the key after `/advisor off` deleted it.

#### Scenario: Work machine gets Fable

- **WHEN** the template renders with `machineType = "work"` and the merge runs on an empty live file
- **THEN** `advisorModel` is `"fable"`

#### Scenario: Personal machine gets Opus

- **WHEN** the template renders with `machineType = "personal"` and the merge runs on an empty live file
- **THEN** `advisorModel` is `"opus"`

#### Scenario: Unset machine type gets Opus

- **WHEN** the template renders with no `machineType` and the merge runs on an empty live file
- **THEN** `advisorModel` is `"opus"`

#### Scenario: A model picked with /advisor is overwritten on apply

- **WHEN** the live file on a `personal` machine holds `"advisorModel": "sonnet"`
- **AND** `chezmoi apply` runs
- **THEN** `advisorModel` is `"opus"`

#### Scenario: /advisor off is undone on apply

- **WHEN** the live file on a `work` machine has no `advisorModel` and holds an unmanaged key such as `theme`
- **AND** `chezmoi apply` runs
- **THEN** `advisorModel` is `"fable"`
- **AND** the unmanaged key keeps its value

#### Scenario: Repeated merge converges

- **WHEN** the merge output for either machine type is fed back as the live file
- **THEN** the second merge produces the same bytes
