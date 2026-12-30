# Proposal

Task: `beads:agentic-task-k70.11`. The policy was decided in `agentic-task-k70.2`.

## Why

Patch, minor and major updates all open only on the first day of a month, so on 1 January 2027 the three are due on the same day and share at most 10 open PRs. An update that does not get a PR that day waits for its next window. `branchConcurrentLimit` is unset, so it inherits the 10 and a branch without a PR takes a slot.

## What Changes

In `renovate.json`:

- Add `branchConcurrentLimit: 20`. Keep `prConcurrentLimit: 10` and `prHourlyLimit: 2`.
- Add `vulnerabilityAlerts.branchConcurrentLimit: 0`, so the new limit does not cap security branches.
- Turn each single day into a week of its own:

| Update | Schedule          | Window                                  |
| ------ | ----------------- | --------------------------------------- |
| patch  | `* * 1-7 * *`     | days 1-7, every month                   |
| minor  | `* * 8-14 */2 *`  | days 8-14, every 2 months from January  |
| major  | `* * 15-21 */3 *` | days 15-21, every 3 months from January |

Release ages, grouping, custom managers and `:maintainLockFilesWeekly` stay as they are.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `renovate-config`: security branches are exempt from the branch limit; the routine limits and the three week-long windows become requirements.

## Impact

- `renovate.json` and the `renovate-config` spec. `README.md` and `docs/manual.html` state no schedule or limit, so they do not change.
- Minor and major updates move from day 1 to the second and third week. With merges during a window, its freed slots can be refilled.
- The first windows under this config start on 1 January 2027 only if it is merged by then.
