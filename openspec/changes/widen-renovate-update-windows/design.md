# Design

## Context

See proposal.md for motivation. Observed on 2026-12-29:

- The bot runs Renovate `45.47.1` (`renovate-debug` blob of PR #331).
- CI and lint-staged validate with `renovate@44.239.1`.
- A draft of the new config passes `renovate-config-validator --strict --no-global` at `45.47.1`, and `--strict` at `44.239.1`.
- There are five `renovate/*` branches and each has an open PR (#245, #279, #280, #281, #331).
- Open PR #333 edits other requirements of the `renovate-config` spec and one custom manager in `renovate.json`.

## Goals / Non-Goals

**Goals:** the limits and schedules of `agentic-task-k70.2`, recorded in the spec.

**Non-Goals:** grouping, release ages, the validator pin and how it is invoked, watching the first windows.

## Decisions

- **Apply the decided policy unchanged.** 10 open PRs is the review budget, 2 per hour does not constrain a week-long window, and 20 branches leave room for branches without a PR. Raising only the branch limit would release few updates, because Renovate opens no PR out of schedule for a branch that has none; the week-long windows are what let a merge free a slot in time.
- **Cron schedules instead of the text ones.** A day range is direct in cron, and the three ranges cannot overlap. `*/2` and `*/3` in the month field give January, March, ... and January, April, ..., the months meant by "every 2 months" and "every 3 months".
- **Explicit `vulnerabilityAlerts.branchConcurrentLimit: 0`.** Security branches are unlimited today only because the unset branch limit inherits the zero `prConcurrentLimit`.
- **No ADR.** The change is easy to revert.

## Assumptions

No human was asked; review these.

- No documentation outside the spec needs an edit: `README.md` and `docs/manual.html` state no schedule or limit.
- The limits and windows belong in `renovate-config` as new requirements; no requirement states them today.
- The "Routine limits are unchanged" scenario keeps its name, and now means that the security overrides do not alter the routine values.
- No leftover branch exists to delete. The implementation checks again.
- The validator stays pinned at `44.239.1`; bumping it is a Renovate update of its own.
- The branch check and the divergence record (tasks 2.2 and 2.3) go in the Beads task notes.

## Risks / Trade-offs

- [Validation proves syntax, not behaviour] → Renovate's behaviour was not observed here; the Dependency Dashboard shows it from the first window.
- [A merge after a window has started leaves less of it; after day 7, patches wait until February] → merge before 1 January 2027.
- [PR #333 merges first or second] → it touches different requirements and a different key of `renovate.json`.
- [PRs left open for a whole window still block new ones] → accepted: the merging pace sets the throughput.

## Migration Plan

Merge to `main`; the bot reads the new config on its next run. To roll back, revert the commit.
