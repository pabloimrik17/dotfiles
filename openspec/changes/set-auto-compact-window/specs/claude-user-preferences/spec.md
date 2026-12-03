## ADDED Requirements

### Requirement: Auto-compact window is pinned

The managed key set SHALL include a top-level `autoCompactWindow` in `dot_claude/modify_settings.json.tmpl` holding the JSON integer `500000` on every machine type. The value SHALL be a bare integer of at least 100000, never a string such as `"400k"` or `"auto"`, because Claude Code accepts only an integer for the top-level key.

#### Scenario: Fresh file gets the window

- **WHEN** the template renders for `machineType` `personal`, `work` or unset, and the merge runs on an empty live file
- **THEN** `autoCompactWindow` is the integer `500000`

#### Scenario: Divergent live value is replaced

- **WHEN** the live file holds `"autoCompactWindow": 1000000`
- **AND** `chezmoi apply` runs
- **THEN** `autoCompactWindow` is `500000`

#### Scenario: Re-apply is byte-identical

- **WHEN** the merge output is fed back as the live file
- **THEN** the second merge produces the same bytes

### Requirement: Per-model overrides survive apply

The merge SHALL NOT manage `modelSettings`. A per-model `autoCompactWindow` that `/autocompact` or the `/config` row saved, and every other per-model key, SHALL keep its live value after `chezmoi apply`.

#### Scenario: A per-model window and effort level survive

- **WHEN** the live file holds `modelSettings.claude-opus-5-5` with `"autoCompactWindow": 1000000` and `"effortLevel": "xhigh"`
- **AND** `chezmoi apply` runs
- **THEN** both keys keep those values
- **AND** the top-level `autoCompactWindow` is `500000`
