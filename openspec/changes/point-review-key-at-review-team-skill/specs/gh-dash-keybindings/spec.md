## ADDED Requirements

### Requirement: The old review-team user command is removed

The repository SHALL NOT ship a `/review-team` user command, and applying it SHALL remove the copy an earlier apply installed, leaving other user commands in place.

#### Scenario: Existing machine applies the repository

- **WHEN** `chezmoi apply` runs on a machine that has `~/.claude/commands/review-team.md`
- **THEN** that file no longer exists
- **AND** other files in the commands directory are untouched

## MODIFIED Requirements

### Requirement: AoE review-team keybinding

The PR keybindings SHALL include an `F` key that uses the shared integration to locate or create the PR worktree through Worktrunk and register, start or reuse its AoE review session in the background. Grouping and the `Review - <base title>` name SHALL follow `ghd-aoe-sessions`. The initial instruction SHALL be `/autonomous:review-team owner/repo#N`, which runs the autonomous plugin's review team on the PR's worktree; the team SHALL report in-session and SHALL NOT post to the PR. An existing stopped review SHALL resume without repeating that initial instruction.

#### Scenario: PR launched as an AoE review team

- **WHEN** the user presses `F` on a PR without a review session
- **THEN** the review session is registered with the selected project group and review title
- **AND** it starts in the background while control returns to gh-dash without an interactive attachment

#### Scenario: Review prompt passed as a single-token slash command

- **WHEN** the review starts for the first time
- **THEN** the `autonomous:review-team` skill is invoked as `/autonomous:review-team owner/repo#N` for the selected PR
- **AND** its instructions are not replaced with an inline copy in the keybinding

#### Scenario: Repeated review shortcut

- **WHEN** the user presses `F` again for the same PR
- **THEN** the corresponding review session is reused
- **AND** a running review is left alone or a stopped review resumes its conversation without another `/autonomous:review-team` submission

#### Scenario: The review team reports in-session

- **WHEN** a review started with `F` finishes
- **THEN** its findings are reported in the session
- **AND** nothing is posted to the pull request
