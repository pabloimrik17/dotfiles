## MODIFIED Requirements

### Requirement: Session identity is independent of its display name

The integration SHALL identify a PR by AoE profile, full repository identity and PR number, and SHALL distinguish normal and review modalities within that identity. Repeating a modality SHALL reuse its existing AoE session ID and preserve its title and conversation. The two modalities SHALL have independent session IDs and conversations even when sharing a worktree. A selected session reported as trashed or archived SHALL be restored to live state through AoE's CLI before reporting normal-mode success or handling the review lifecycle, preserving its current title, group and conversation. When lifecycle state is absent, the integration SHALL retain its existing reuse behavior without issuing restoration commands.

#### Scenario: Repeated normal shortcut

- **WHEN** the user repeats `f` for a PR with an existing normal session
- **THEN** the same session ID and title are retained
- **AND** no additional session, inference request or agent launch occurs

#### Scenario: Both modalities exist

- **WHEN** normal and review sessions are created for the same PR
- **THEN** they use different session IDs and independent conversations
- **AND** repeating either shortcut selects only its corresponding modality

#### Scenario: Similar names do not identify sessions

- **WHEN** another PR, repository or AoE profile has a session with the same display title
- **THEN** that session is not reused for the selected PR

#### Scenario: Reuse a trashed normal session

- **WHEN** the user presses `f` and the selected normal session is reported as `trashed`
- **THEN** the integration restores that session in its selected AoE profile before returning `queued`
- **AND** the session is live with the same ID, current title, group and conversation
- **AND** no new session, naming inference or agent launch occurs

#### Scenario: Reuse an archived normal session

- **WHEN** the user presses `f` and the selected normal session is reported as `archived`
- **THEN** the integration unarchives that session in its selected AoE profile before returning `queued`
- **AND** the session is live with the same ID, current title, group and conversation
- **AND** no new session, naming inference or agent launch occurs

#### Scenario: Restore a session that was archived before being trashed

- **WHEN** the selected session is trashed and restoring it returns it to archived state
- **THEN** the integration also unarchives that same session within the invocation
- **AND** normal-mode success or review lifecycle handling occurs only after it becomes live

#### Scenario: Restore before resuming a review

- **WHEN** the user presses `F` for a stopped review with an existing conversation and its session is trashed or archived
- **THEN** the session becomes live before the review is started
- **AND** the same session ID resumes its own explicit conversation without another initial `/autonomous:review-team` or `/review-team` submission

#### Scenario: Live session needs no restoration

- **WHEN** the selected session is reported as `live`
- **THEN** the integration issues neither restore nor unarchive
- **AND** normal queuing and the existing review start, running and resume behavior remain unchanged

#### Scenario: Older list output omits lifecycle state

- **WHEN** AoE's list output omits the selected session's lifecycle state
- **THEN** the integration retains the existing reuse behavior without restore or unarchive commands
- **AND** the missing field does not cause an incompatible-output error

### Requirement: Reviews start once and resume their own conversation

A newly registered review SHALL start in the background with `/autonomous:review-team owner/repo#N`. Repeating `F` for a running review SHALL leave its process and conversation unchanged. Repeating it for a stopped review SHALL resume that review's explicit conversation without resending the initial review command. A registered review that has never started SHALL still receive its initial command on its first launch.

#### Scenario: Register and start a new review

- **WHEN** the user presses `F` and no review session exists for the PR
- **THEN** a review session is registered and started in the background
- **AND** its initial instruction identifies the selected repository and PR

#### Scenario: Existing stopped review

- **WHEN** the user presses `F` for a stopped review with an existing conversation
- **THEN** that session ID is started using that conversation's explicit resume target
- **AND** `/autonomous:review-team` is not submitted again

#### Scenario: Existing running review

- **WHEN** the user presses `F` for a review whose process already exists
- **THEN** no restart or additional review instruction occurs

#### Scenario: Required conversation is missing

- **WHEN** a previously started review is expected to resume but its conversation can no longer be found
- **THEN** the integration reports failed resumption
- **AND** it does not silently start a fresh review or select another conversation from the shared worktree

#### Scenario: Stopped review registered with the old command

- **WHEN** the user presses `F` for a stopped review that was registered with `/review-team owner/repo#N`
- **THEN** the integration reports failed resumption, because AoE recorded no conversation for it
- **AND** no review instruction is submitted under either name and no fresh review starts
