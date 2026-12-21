## MODIFIED Requirements

### Requirement: Registered gh-dash reviews omit the bootstrap prompt on explicit resume

The shim SHALL apply review-specific argument handling only when `AOE_PROFILE` and `AOE_INSTANCE_ID` identify a registered managed review for the current worktree. On an explicit `--resume` of that review, it SHALL remove only the matching `/autonomous:review-team owner/repo#N` or older `/review-team owner/repo#N` instruction, whether represented as two arguments or one combined argument, and preserve every other argument and its boundaries. A fresh first launch using `--session-id` SHALL retain its initial instruction. The shim SHALL NOT substitute `--continue` for the explicit resume target.

If a previously started managed review is being reopened but AoE substitutes a fresh launch because the conversation is missing, the integration SHALL stop with a resumption diagnostic rather than repeat the bootstrap prompt.

#### Scenario: Resume with the current two-argument bootstrap

- **WHEN** a registered review for `owner/repo#123` receives `/autonomous:review-team`, `owner/repo#123`, `--resume` and its conversation ID as separate arguments
- **THEN** only the first two matching prompt arguments are omitted
- **AND** the explicit resume flag, conversation ID and other arguments remain unchanged

#### Scenario: Resume with a combined bootstrap argument

- **WHEN** a registered review resumes with one argument equal to `/autonomous:review-team owner/repo#123`
- **THEN** that exact argument is omitted without splitting or changing other arguments

#### Scenario: Resume a review registered with the old command

- **WHEN** a registered review for `owner/repo#123` resumes with `/review-team` and `owner/repo#123` as two arguments, or with one argument equal to `/review-team owner/repo#123`
- **THEN** that instruction is omitted and every other argument is unchanged

#### Scenario: First launch still reviews

- **WHEN** a registered review is launched for the first time with `--session-id`
- **THEN** its matching initial review instruction is preserved

#### Scenario: Unmanaged or mismatched invocation

- **WHEN** the AoE identity is absent, the invocation is not a registered review, or its worktree or PR reference does not match
- **THEN** arguments are forwarded unchanged
- **AND** a normal session, another AoE session or a manual Claude invocation is not affected

#### Scenario: Resume keeps project Node activation

- **WHEN** a registered review resumes in a worktree with an installed pinned Node version
- **THEN** its initial review prompt is omitted and its explicit conversation resumes
- **AND** Claude and its subprocesses inherit the pinned Node path as before

#### Scenario: Previously started review would become a fresh conversation

- **WHEN** a known previously started review is being reopened and AoE supplies a fresh launch in place of the missing conversation
- **THEN** the launch is rejected with a resumption diagnostic
- **AND** the review command is not submitted to a new conversation
