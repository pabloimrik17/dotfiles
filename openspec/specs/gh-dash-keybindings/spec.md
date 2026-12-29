# gh-dash-keybindings Specification

## Purpose

Defines the custom gh-dash keybindings, which open PRs in AoE sessions, tuicr and lazygit, and keeps them from colliding with the keys that gh-dash reserves.

## Requirements

### Requirement: All keybindings have a name field

Every keybinding entry in `config.yml` SHALL include a `name` field with a human-readable description so the gh-dash help menu displays meaningful labels.

#### Scenario: Help menu shows keybinding names

- **WHEN** user opens the gh-dash help menu
- **THEN** each custom keybinding displays its `name` value instead of the raw command

### Requirement: Universal lazygit keybinding

The universal keybindings SHALL include a `J` key that opens lazygit in the repo directory using direct execution (no tmux).

#### Scenario: Lazygit opens in repo directory

- **WHEN** user presses `J` on any item
- **THEN** gh-dash suspends TUI, runs `cd {{.RepoPath}} && lazygit`, and resumes TUI on exit

### Requirement: Custom keybindings SHALL NOT collide with built-in defaults

No custom keybinding SHALL use a key that is assigned to a built-in gh-dash function in the same view context. Specifically, the keys of the scenario "The keys reserved for built-ins" are reserved. The custom bindings SHALL leave `t` (toggle smart filtering) and `L` (label) available to the built-ins. CI checks use `i`/`I` (direct/tmux), and lazygit uses universal `J`; their commands SHALL remain unchanged when rebinding.

#### Scenario: No collision with navigation defaults

- **WHEN** the config is loaded by gh-dash
- **THEN** the built-in `g` (first item), `G` (last item), `R` (refresh all) navigation keys function as documented

#### Scenario: No collision with PR defaults

- **WHEN** user is in PR view
- **THEN** the built-in `C` (checkout), `W` (mark ready for review), `t` (toggle smart filtering), and `L` (label) keys function as documented

#### Scenario: The keys reserved for built-ins

- **WHEN** a key is chosen for a custom keybinding
- **THEN** it is none of the keys gh-dash reserves in the same view context:
    - Universal/Navigation: `g`, `G`, `j`, `k`, `h`, `l`, `r`, `R`, `q`, `?`, `/`, `p`, `P`, `o`, `y`, `Y`, `ctrl+c`, `ctrl+d`, `ctrl+u`, `ctrl+s`, and the arrow/`home`/`end` aliases
    - PR view: `a`, `A`, `c`, `C`, `d`, `e`, `L`, `m`, `s`, `t`, `u`, `v`, `w`, `W`, `x`, `X`, `[`, `]`, `V`, `space`
    - Section mode (`ctrl+s` prefix): `n` (`ctrl+s n`, new section) and `x` (`ctrl+s x`, remove section); custom keys dispatch before section mode, so a custom `n` or `x` would shadow them

### Requirement: The built-in key tables are rechecked on upgrades

The built-in key tables SHALL be rechecked when changing bindings or upgrading gh-dash. The reserved keys were verified against gh-dash v4.26.2 (the installed binary reports `version dev` with module version `v4.26.2`): [`keys.go`](https://github.com/dlvhdr/gh-dash/blob/v4.26.2/internal/tui/keys/keys.go), [`prKeys.go`](https://github.com/dlvhdr/gh-dash/blob/v4.26.2/internal/tui/keys/prKeys.go), and the adjacent `issueKeys.go`, `branchKeys.go`, and `notificationKeys.go` tables.

#### Scenario: gh-dash is upgraded

- **WHEN** a binding changes or gh-dash is upgraded
- **THEN** the custom keys are compared with the built-in key tables of the version in use

### Requirement: Section-mode second strokes stay reserved

The [`ui.go` dispatch order](https://github.com/dlvhdr/gh-dash/blob/v4.26.2/internal/tui/ui.go) checks custom commands before section mode, so `n` and `x` SHALL remain reserved as second strokes. `J` is free across the PR, issue, branch and notification views; `i`/`I` are also free when PR actions are available inside notifications.

#### Scenario: Section mode keeps its keys

- **WHEN** the user presses `ctrl+s n` or `ctrl+s x`
- **THEN** the built-in section action runs, because no custom binding uses `n` or `x`

### Requirement: AoE session queue keybinding

The PR keybindings SHALL include an `f` key that uses the shared gh-dash/AoE integration to locate or create the PR's worktree via Worktrunk and register or reuse its normal AoE session without launching it. The operation SHALL use direct execution and return to gh-dash without attaching to the AoE TUI. Grouping, naming and reuse SHALL follow `ghd-aoe-sessions`.

#### Scenario: PR queued as an AoE session

- **WHEN** the user presses `f` on a PR
- **THEN** the shared integration obtains the PR worktree through Worktrunk using the repository path
- **AND** it queues or reuses the normal session and returns to gh-dash without launching an agent

### Requirement: The f command carries no free text

The rendered `f` command SHALL pass repository identity, PR number and repository path without embedding free-text PR titles or descriptions.

#### Scenario: Session title is not user-controlled free text

- **WHEN** a PR title contains a single quote, such as `fix don't crash`
- **THEN** the rendered `f` command does not embed `{{.Title}}`
- **AND** PR metadata is retrieved and handled as data by the shared integration

### Requirement: AoE review-team keybinding

The PR keybindings SHALL include an `F` key that uses the shared integration to locate or create the PR worktree through Worktrunk and register, start or reuse its AoE review session in the background. Grouping and the `Review - <base title>` name SHALL follow `ghd-aoe-sessions`.

#### Scenario: PR launched as an AoE review team

- **WHEN** the user presses `F` on a PR without a review session
- **THEN** the review session is registered with the selected project group and review title
- **AND** it starts in the background while control returns to gh-dash without an interactive attachment

### Requirement: The review instruction is submitted once

The initial instruction of the `F` review SHALL be `/review-team owner/repo#N`, invoking the existing three reviewers (`/code-review:code-review`, `/code-review` and `/verify`); they SHALL report in-session and SHALL NOT post to the PR. An existing stopped review SHALL resume without repeating that initial instruction.

#### Scenario: Review prompt passed as a single-token slash command

- **WHEN** the review starts for the first time
- **THEN** the existing `/review-team` command receives `owner/repo#N` for the selected PR
- **AND** its instructions are not replaced with an inline copy in the keybinding

#### Scenario: Repeated review shortcut

- **WHEN** the user presses `F` again for the same PR
- **THEN** the corresponding review session is reused
- **AND** a running review is left alone or a stopped review resumes its conversation without another `/review-team` submission

### Requirement: AoE queue keybindings omit --trust-hooks

The `f` and `F` keybindings and the shared commands they invoke SHALL NOT pass `--trust-hooks` to AoE, so repositories reviewed through these shortcuts do not acquire automatic hook or project-MCP trust.

#### Scenario: Review binding does not auto-trust repo hooks

- **WHEN** the user presses `F` on a PR from an untrusted fork
- **THEN** neither the rendered command nor its delegated AoE invocations contain `--trust-hooks`

### Requirement: Lowercase/uppercase pattern for direct/tmux variants

All custom PR keybindings that have both a direct and tmux variant SHALL use lowercase for direct execution and uppercase for the tmux variant of the same action. AoE keybindings SHALL remain exempt: their queue and background lifecycle operations do not take over the terminal and have no tmux variant. Instead, `f` queues or reuses a normal session and `F` starts or resumes a review-team session.

#### Scenario: Pattern is consistent across interactive custom PR keybindings

- **WHEN** inspecting the keybindings config
- **THEN** `i`/`I` (CI checks) and `z`/`Z` (tuicr review) follow lowercase=direct and uppercase=tmux

#### Scenario: AoE queue keybindings use the session/review convention

- **WHEN** inspecting the `f` and `F` keybindings
- **THEN** `f` queues or reuses a normal AoE session and `F` starts or resumes an AoE review-team session
- **AND** neither has a tmux variant

### Requirement: PR tuicr review keybinding (direct)

The PR keybindings SHALL include a `z` key that opens the selected PR in tuicr using direct execution. The command SHALL be `cd {{.RepoPath}} && tuicr pr {{.PrNumber}}` and SHALL use only deterministic tokens (no `{{.Title}}`), per the injection rule documented for the AoE bindings. The retired Claude bindings leave `i`/`I` available for CI checks.

#### Scenario: tuicr opens for a PR (direct)

- **WHEN** the user presses `z` on a PR
- **THEN** gh-dash suspends its TUI, tuicr opens the PR diff, and quitting tuicr resumes gh-dash where it was

### Requirement: The tuicr bindings use a free key pair

The tuicr bindings SHALL use `z`/`Z`. `z` is free: gh-dash binds `e` (expand description) and the other obvious mnemonics as built-ins, and `n` is the second stroke of the built-in `ctrl+s n` (new section), which a custom `n` would shadow because gh-dash dispatches custom keys before section mode; `z`/`Z` remains an unbound lowercase/uppercase pair in gh-dash v4.26.2.

#### Scenario: The pair is unbound

- **WHEN** gh-dash v4.26.2 loads the config
- **THEN** no built-in binding uses `z` or `Z`

### Requirement: PR tuicr review keybinding (tmux popup)

The PR keybindings SHALL include a `Z` key that opens the selected PR in tuicr inside a tmux popup. The command SHALL use `tmux display-popup -E` with tuicr running in `{{.RepoPath}}`, a size of at least 90% x 90%, and a title carrying `{{.RepoName}}#{{.PrNumber}}`. The popup's gain over a split is a framed, titled, near-full-size view.

#### Scenario: tuicr opens over gh-dash in a popup

- **WHEN** the user presses `Z` on a PR while inside a tmux session
- **THEN** a titled popup opens running `tuicr pr <n>`, and gh-dash stays suspended until it closes

### Requirement: The tuicr popup reaches the repository with cd

The working directory of the tuicr popup SHALL be reached by a `cd` inside the popup payload, not by tmux's `-d` flag: gh-dash renders `{{.RepoPath}}` with an unexpanded `~`, and tmux silently falls back to `$HOME` rather than tilde-expanding a start-directory.

#### Scenario: The repository path starts with a tilde

- **WHEN** the user presses `Z` and `{{.RepoPath}}` holds an unexpanded `~`
- **THEN** tuicr runs in that repository, not in `$HOME`

### Requirement: Closing the tuicr popup resumes gh-dash

Closing tuicr in the popup SHALL close the popup and resume gh-dash with section and selection intact. As with `z`, gh-dash is suspended while the popup is open: it runs custom commands in the foreground, and `display-popup` does not return until the popup closes.

#### Scenario: Closing the popup returns to gh-dash intact

- **WHEN** the user quits tuicr inside the popup
- **THEN** the popup closes and gh-dash resumes on the same section and selection

### Requirement: Retired Claude PR shortcuts

The custom PR keybindings SHALL NOT assign `b`, `B`, `i`, or `I` to launch Claude or switch to a PR worktree.

#### Scenario: Retired Claude actions are absent from custom PR bindings

- **WHEN** the configured gh-dash PR keybindings are inspected
- **THEN** no custom entry with key `b`, `B`, `i`, or `I` launches Claude or switches to a PR worktree
