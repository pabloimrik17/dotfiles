## Purpose

Define the account, quota, security, and operator-control contract for global Claude Code identity switching on personal and work Macs.

## Requirements

### Requirement: Account enrollment follows the immutable machine type

The guided setup SHALL use native claude-swap account aliases. A personal machine SHALL contain the required `personal`, `work` and `work2`, SHALL permit the optional `personal2`, and SHALL finish its first enrollment with `personal` active. A work machine SHALL contain only the required `work` and `work2`, SHALL count as complete only while one of them is the current Claude login, and SHALL finish its first enrollment with `work` active.

#### Scenario: Personal machine completes enrollment

- **WHEN** guided setup completes a first enrollment on a personal machine
- **THEN** `cswap list --json` identifies usable aliases `personal`, `work` and `work2`, plus `personal2` only if the user enrolled it
- **AND** `cswap status --json` identifies `personal` as the active default account

#### Scenario: Work machine completes enrollment

- **WHEN** guided setup completes a first enrollment on a work machine
- **THEN** `cswap list --json` identifies `work` and `work2` as the only managed accounts
- **AND** `cswap status --json` identifies `work` as active

#### Scenario: Unexpected account on work machine

- **WHEN** setup finds any managed account other than `work` and `work2` on a work machine
- **THEN** it reports the machine as non-compliant and explains how to remove the account explicitly
- **AND** it does not delete or silently disable the credential

#### Scenario: Work machine with an unmanaged login

- **WHEN** a work machine has `work` and `work2` enrolled and the current Claude login is neither
- **THEN** `claude-swap-setup --check` reports the setup incomplete
- **AND** the guided setup switches to `work` without capturing anything or adding `--auto-switch`

### Requirement: Completeness depends on the required aliases

The completeness of a personal machine SHALL depend only on the required aliases, never on which account is active.

#### Scenario: Setup check with another account active

- **WHEN** every required account is enrolled and an account other than the first-enrollment default is active
- **THEN** `claude-swap-setup --check` reports the setup complete
- **AND** no command switches the active account

#### Scenario: Existing machine lacks work2

- **WHEN** a personal or work machine enrolled before `work2` existed has every other required account
- **THEN** `claude-swap-setup --check` reports the setup incomplete
- **AND** the guided setup captures only `work2` and leaves the other accounts unchanged

### Requirement: The guide warns about /logout

The guide SHALL warn not to run `/logout` before capturing the current account.

#### Scenario: Capturing the next account

- **WHEN** the guide asks the user to authenticate another Claude subscription
- **THEN** it explicitly warns that `/logout` can revoke the refresh token being preserved

### Requirement: Public autoswitch policy is declarative

Dotfiles SHALL manage only the public claude-swap `settings.json` with schema version 1 and this autoswitch policy: strategy `priority-consume-first`, threshold 85% for accounts without their own line, no `weeklyThreshold`, interval 60 seconds, cooldown 300 seconds, hysteresis 10 percentage points, API-key accounts excluded, unhealthy threshold three ticks, and no model-specific limit. Missing unspecified preferences, including the update check, SHALL use upstream defaults.

#### Scenario: Managed settings are rendered

- **WHEN** `chezmoi apply` runs on a supported Mac
- **THEN** `~/.claude-swap-backup/settings.json` contains the agreed autoswitch values and no `weeklyThreshold`
- **AND** claude-swap accepts the file without falling back to defaults because of invalid data

#### Scenario: Runtime edit drifts from policy

- **WHEN** a user temporarily changes a managed autoswitch value through claude-swap
- **THEN** `chezmoi diff` exposes the drift
- **AND** the next apply restores the repository value

#### Scenario: Account-wide windows only

- **WHEN** the engine evaluates account utilization
- **THEN** each account's line applies to both its 5-hour and 7-day windows
- **AND** model-specific limits, extra usage, and API-key accounts do not expand the eligible pool

### Requirement: Exhaustion and unhealthy telemetry degrade safely

If no account is below its lines, the system SHALL expose the upstream blocked state and stay on the active account without switch loops or paid fallback, even when the active account is exhausted. Three consecutive unknown readings for the active account SHALL permit failover only to an account with known usage below its lines. An unequivocal at-limit or authentication failure SHALL permit immediate failover to such an account.

#### Scenario: Both accounts exhausted

- **WHEN** every account in rotation is at or above one of its lines and the active account has zero usable headroom
- **THEN** the engine reports `BLOCKED`, keeps a visible status, and stays on the active account until a window recovers
- **AND** it does not select an API key, a paid extra-usage path, or an account above its lines

#### Scenario: One transient read failure

- **WHEN** one usage poll for the active account is unknown but Claude remains otherwise usable
- **THEN** no failover occurs on that first unhealthy tick

#### Scenario: Three consecutive unknown readings

- **WHEN** the active account has unknown usage for three consecutive engine ticks and another account has known usage below its lines
- **THEN** upstream failover may switch to that account

#### Scenario: No readable candidate

- **WHEN** the active account is unhealthy and no candidate has readable usable quota
- **THEN** the engine remains blocked rather than switching to an unknown destination

### Requirement: Manual choice and restart preserve the active identity

Manual switches SHALL change the global default identity, not launch an isolated `cswap run` session. Restarting the menu or Mac, or re-running setup, SHALL preserve the current active identity and persisted anti-flap state rather than forcing the first-enrollment default. The exceptions are a run that completes an incomplete setup, which ends on the first-enrollment default, and an unmanaged login on a work machine, which setup replaces with `work`.

#### Scenario: User switches globally to work

- **WHEN** a user runs `cswap switch work` or the corresponding shell alias
- **THEN** Claude Code's global active credential changes to `work`
- **AND** no isolated profile is created

#### Scenario: Mac restarts while work is active

- **WHEN** a personal Mac restarts with `work` active below its lines, `personal2` not usable, and `work`'s weekly window resetting before `work2`'s
- **THEN** the menu resumes with `work` active
- **AND** recovery of `personal` alone does not force a switch

### Requirement: Autoswitch can override a manual choice

While autoswitch is on, a manual choice SHALL hold only until the engine prefers another account: a usable higher tier, or within a tier a usable account whose weekly window resets sooner. To keep the choice, the user SHALL pause Auto-switch in the menu.

#### Scenario: Manual lower-tier choice while autoswitch is on

- **WHEN** the user switches a personal Mac to `work` while `personal2` is below its lines and Auto-switch is on
- **THEN** the engine switches back to `personal2` on a following tick

#### Scenario: Paused autoswitch keeps a manual choice

- **WHEN** the user pauses Auto-switch in the menu and switches to another account
- **THEN** that account stays active until the user switches again or resumes Auto-switch

#### Scenario: Manual choice within the work tier

- **WHEN** the user switches a work Mac to the work account whose weekly window resets later while the other is below its lines and Auto-switch is on
- **THEN** the engine switches back to the account that resets sooner on a following tick

### Requirement: Credentials and runtime state remain outside Git

Claude account credentials SHALL be owned by claude-swap and Claude Code, preferring macOS Keychain. The upstream `0600` local credential fallback is permitted when Keychain is unavailable. Dotfiles SHALL NOT import, export, template, or commit credentials, plaintext exports, cache, quarantine data, autoswitch state, or the backup root as a whole.

#### Scenario: Keychain is available

- **WHEN** an account is captured on macOS with Keychain access
- **THEN** claude-swap stores its backup through the macOS credential backend
- **AND** no secret appears in the chezmoi source state

#### Scenario: Upstream uses its file fallback

- **WHEN** Keychain is unavailable and claude-swap falls back to local credential files
- **THEN** the files remain under the runtime-owned backup directory with owner-only permissions
- **AND** chezmoi does not add them to source state

#### Scenario: Plaintext export exists

- **WHEN** a user creates a `cswap export`
- **THEN** the documentation identifies it as sensitive plaintext
- **AND** the repository never treats it as a bootstrap artifact

### Requirement: Known upstream limitations remain visible

The documented operating contract SHALL state that autoswitch is best effort and that switch lines are not usage caps. It SHALL describe the accepted stale-usage risk under upstream issue #208, the manual-switch recovery path, Keychain access recovery for a login agent, and possible Remote Control or Artifact affinity to the prior identity. Dotfiles SHALL NOT carry a fork or custom watcher to mask those limitations.

#### Scenario: Usage endpoint returns HTTP 429

- **WHEN** upstream reuses stale last-good usage and an expected switch does not occur
- **THEN** the user can identify the known limitation from the documentation and perform a global manual switch

#### Scenario: Menubar cannot read Keychain

- **WHEN** the login agent cannot refresh credentials because macOS denies Keychain access
- **THEN** the recovery guide directs the user through the upstream terminal/menu recovery flow

#### Scenario: Long-lived identity-affine feature is in use

- **WHEN** Remote Control or an Artifact remains associated with the prior account after a switch
- **THEN** the manual warns that the feature may need to be restarted or republished under the active identity

#### Scenario: Active account passes its line

- **WHEN** no account in rotation is below its lines and the active account keeps climbing
- **THEN** the documentation explains that the engine keeps using the active account up to exhaustion
- **AND** it tells the user to slow down or switch manually, knowingly spending a reserve

### Requirement: Optional personal2 account

A personal machine SHALL permit, but never require, a `personal2` account. Its presence, absence, lapsed login or held-out state SHALL NOT affect setup completeness or produce setup warnings. In unpaid months it SHALL be held out of rotation with the upstream disable control. A work machine SHALL treat `personal2` like any other account outside the work accounts.

#### Scenario: Optional account absent

- **WHEN** a personal machine has `personal`, `work` and `work2` enrolled and no `personal2`
- **THEN** `claude-swap-setup --check` reports the setup complete

#### Scenario: Optional account lapsed

- **WHEN** `personal2` is enrolled but its subscription is unpaid or its login has expired
- **THEN** `claude-swap-setup --check` reports the setup complete
- **AND** the setup prints no warning about `personal2`

#### Scenario: Unpaid month

- **WHEN** the user holds `personal2` out of rotation with `cswap disable personal2` or the menu control
- **THEN** autoswitch never selects `personal2`
- **AND** an explicit `cswap switch personal2` still activates it

#### Scenario: personal2 on a work machine

- **WHEN** setup finds `personal2` on a work machine
- **THEN** it reports the machine as non-compliant and explains how to remove the account explicitly
- **AND** it does not delete or silently disable the credential

### Requirement: Per-account lines protect shared accounts

Each account SHALL carry its own switch line per machine type, applied to both its 5-hour and 7-day windows. On a personal machine the lines SHALL be `personal2` 95, `work` 70, `work2` 70 and `personal` 80. On a work machine they SHALL be `work` 95 and `work2` 95. No account at or above any of its lines SHALL be chosen as an automatic target. Lines SHALL govern only departure and landing: when no account qualifies, the active account SHALL remain active until it is exhausted.

#### Scenario: Work above its line is skipped

- **WHEN** on a personal machine `personal2` is at its line, `work` is at 72 % and `work2` at 75 % on their 7-day windows, and `personal` is at 40 % on both windows
- **THEN** the engine switches to `personal`, not to a work account

#### Scenario: No account qualifies

- **WHEN** every account in rotation is at or above one of its lines
- **THEN** the engine stays on the active account and reports the upstream blocked state
- **AND** the active account keeps serving Claude Code past its line until it is exhausted

#### Scenario: Work machine keeps a safety margin

- **WHEN** on a work machine the active work account reaches 95 % on its 5-hour or 7-day window and the other work account is below 95 % on both
- **THEN** the engine switches globally to the other work account

### Requirement: Rotation policy is a documented trial

The tiers and lines of both machine types SHALL be marked as a trial policy, chosen from the two-machine simulation recorded in the design of change `add-work2-rotation-policies` and kept in that change's `simulation/` folder. Changes to them SHALL come through a later change informed by real usage, reviewed from the claude-swap log.

#### Scenario: Reader finds the trial status

- **WHEN** a maintainer reads this capability or the manual's claude-swap subsection
- **THEN** they learn that the tiers and lines of both machine types are a trial
- **AND** they can follow a reference to the simulation and the design that records its criteria

#### Scenario: Retuning goes through a change

- **WHEN** usage evidence calls for different tiers or lines
- **THEN** a new OpenSpec change updates the repository values
- **AND** a runtime-only edit is not treated as the new policy

### Requirement: Personal machine rotation orders accounts by tier

On a personal machine, autoswitch SHALL use `priority-consume-first` with tiers `personal2` 100, `work` 50, `work2` 50 and `personal` 10. It SHALL keep or move to the highest-tier account below all of its lines, returning to a higher tier as soon as one is usable, subject to the 300-second cooldown. Within a tier it SHALL prefer the account whose weekly window resets sooner. Accounts held out of rotation SHALL be skipped.

#### Scenario: Higher tier becomes usable

- **WHEN** `work` is active below its lines and `personal2`'s 5-hour window resets below its line
- **THEN** the engine switches globally to `personal2` once the cooldown allows it

#### Scenario: Active account reaches its line

- **WHEN** `personal2` is active and reaches 95 % on its 5-hour or 7-day window while a work account is below 70 % on both
- **THEN** the engine switches globally to that work account

#### Scenario: Sooner reset first within the work tier

- **WHEN** `personal2` is above its line and both work accounts are below 70 % on both windows
- **THEN** the engine selects the work account whose weekly window resets sooner

#### Scenario: Shared accounts are used in tier order

- **WHEN** `personal2`, `work` and `work2` are at or above their lines and `personal` is below 80 % on both windows
- **THEN** the engine switches globally to `personal`

#### Scenario: Optional account held out

- **WHEN** `personal2` is disabled or not enrolled
- **THEN** the rotation uses the work accounts and then `personal`

### Requirement: Work machine rotates between the work accounts

On a work machine, autoswitch SHALL be on and SHALL use `priority-consume-first` with `work` and `work2` at the same tier. It SHALL keep or move to the work account below all of its lines whose weekly window resets sooner, subject to the 300-second cooldown, and SHALL never choose an account above a line.

#### Scenario: Sooner reset is consumed first

- **WHEN** both work accounts are below 95 % on both windows and the inactive one's weekly window resets sooner
- **THEN** the engine switches globally to that account once the cooldown allows it

#### Scenario: Both work accounts above their lines

- **WHEN** both work accounts are at or above 95 % on one of their windows
- **THEN** the engine stays on the active account and reports the upstream blocked state

#### Scenario: Shared settings serve both machine types

- **WHEN** `chezmoi apply` renders the managed `settings.json` on a work machine
- **THEN** it holds the same strategy and global values as on a personal machine

### Requirement: Heavy work weeks hold the work accounts out on the personal machine

The documented operating contract SHALL state that the policy keeps the work Mac wall-free up to 1.5 times its measured weekday demand while `personal2` is usable, and up to that demand in a month without it, not beyond. For a week above 1.5 times, the user SHALL hold `work` and `work2` out of the personal machine's rotation with the upstream disable control from the weekend before, and re-enable them afterwards. The setup SHALL NOT re-enable or warn about held-out work accounts.

#### Scenario: Work accounts held out on the personal machine

- **WHEN** the user runs `cswap disable work` and `cswap disable work2` on a personal machine
- **THEN** that machine's autoswitch never selects either work account
- **AND** an explicit `cswap switch work` still activates it

#### Scenario: Setup keeps the hold-out

- **WHEN** the work accounts are held out and `claude-swap-setup`, `--check` or `--apply-policy` runs on the personal machine
- **THEN** the setup reports completeness as usual and both accounts stay held out

#### Scenario: Month without personal2 accepts walls below 1.5 times

- **WHEN** `personal2` is held out and the user expects a work week between 1 and 1.5 times the measured work-Mac demand
- **THEN** the work accounts stay in the personal machine's rotation
- **AND** the work Mac may wall for up to the simulated 97 min

#### Scenario: Reader learns the limit

- **WHEN** a maintainer reads the manual's claude-swap subsection
- **THEN** it states the 1.5× limit, the 1× limit without `personal2` and the walls accepted between them, and the hold-out step for weeks above 1.5×

### Requirement: Setup activates autoswitch through the upstream service

Dotfiles SHALL leave `menubar_settings.json` application-owned. On both machine types, the setup run that completes a missing required account SHALL run a side-effect-free dry run and then install the service with `cswap menubar --install-service --auto-switch`. Later setup runs SHALL retry it until one succeeds. Other runs SHALL install or refresh the service without the flag. Pause, notifications and manual controls SHALL use the upstream menu, not a second daemon or notification layer.

#### Scenario: Activation follows the dry run

- **WHEN** a guided setup run enrolls the last missing required account on a personal or work machine
- **THEN** it runs `cswap auto --once --dry-run` before installing the service with `--auto-switch`
- **AND** it does not edit `menubar_settings.json`

#### Scenario: Failed activation is retried

- **WHEN** the run that captures the last missing required account fails before installing the service, a failed dry run included, and a later setup run starts on the now complete setup
- **THEN** that later run runs the dry run and installs the service with `--auto-switch`
- **AND** the run after it uses no flag

#### Scenario: Repair run survives a failed dry run

- **WHEN** `cswap auto --once --dry-run` fails during a repair, `--reauth` or `--enroll personal2` run on a complete setup
- **THEN** the setup warns and still installs or refreshes the service without `--auto-switch`

#### Scenario: Repair run keeps a pause

- **WHEN** the user has paused Auto-switch in the menu and later runs `claude-swap-setup` or `--reauth` on a complete setup
- **THEN** the service is installed or refreshed without `--auto-switch`
- **AND** Auto-switch stays paused

#### Scenario: User pauses automatic switching

- **WHEN** the user disables auto-switch from the menu
- **THEN** the menu-hosted engine stops making automatic account changes
- **AND** no parallel dotfiles-managed engine continues switching
