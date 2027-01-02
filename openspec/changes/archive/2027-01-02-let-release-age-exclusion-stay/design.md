## Context

See proposal.md for the motivation. The floor is set in `bunfig.toml`, and the pinned Bun version is in `.bun-version` and in `packageManager` of `package.json`. The term Release-age exclusion is defined in `GLOSSARY.md`. Task: beads:agentic-task-6c2p.143.

## Goals / Non-Goals

**Goals:**

- The spec states the agreed exclusion policy and claims no more than `bunfig.toml` does.

**Non-Goals:**

- Adding an actual exclusion.
- Changing Renovate, including how it treats vulnerability fixes less than a day old.
- A check that enforces the limit to actively exploited CRITICAL vulnerabilities.
- A note about removing exclusions in AGENTS.md or CLAUDE.md.

## Decisions

- **The old requirement is removed and two are added.** The scenario name "Emergency exception is temporary" becomes false, and OpenSpec 2.4.2 rejects a modified requirement that drops a scenario. The floor and the exclusion rule are separate because together they pass the 500-character limit of strict validation. Alternative considered: modify the requirement in place, which keeps the false name.
- **The review stays.** The pull request names the advisory and the person approves it, because nothing else enforces the CRITICAL limit.
- **The exclusion may stay.** The person decided this. An exclusion names one exact version, so it does not let any later version skip the floor. Alternative considered: a follow-up task per exclusion, which the person rejected.
- **`"1d"` replaces `86400`.** It is the person's preferred format.
- **No ADR.** The change is easy to reverse.

## Assumptions

Made with no human while preparing this proposal:

- "Only for an actively exploited CRITICAL vulnerability" includes a dependency that the fix needs and that is less than a day old. Without it the fix could not install. It needs its own exact `name@version`, under the same advisory.
- The `GLOSSARY.md` definition of Release-age exclusion is widened to match, so that it covers such a dependency.
- The two new requirement names and the new scenarios are the proposal's own wording.

## Risks / Trade-offs

- [An older Bun, such as 1.4.2, fails on `"1d"`] → Accepted: the repository pins its Bun version.
- [Nothing enforces the CRITICAL limit] → The pull request names the advisory and the person approves it.
- [Entries accumulate in `bunfig.toml`] → Accepted: each one names a single version, and anyone changing dependencies may remove it once that version is a day old.
