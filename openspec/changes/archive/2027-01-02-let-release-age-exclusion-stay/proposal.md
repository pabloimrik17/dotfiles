## Why

The `bun-init` spec asks for a follow-up task to remove an emergency release-age exclusion and forbids one that stays. The agreed policy lets an exclusion stay. The same requirement names an old Bun version and does not say that `bunx` ignores `bunfig.toml`, so it claims more than the setting does.

## What Changes

- A Release-age exclusion is allowed only for an actively exploited CRITICAL vulnerability, as an exact `name@version`. The pull request that adds it names the advisory and the person approves it.
- An exclusion may stay in `bunfig.toml`. No follow-up task is required, and "No standing age exclusion SHALL be added" is removed.
- The release-age floor and its scenarios allow for an excluded version, and say that the floor does not cover `bunx`.
- The locked-install scenario names "the pinned Bun version" instead of 1.3.14.
- `bunfig.toml` writes the floor as `"1d"` instead of `86400`. The duration is the same, but a Bun version too old to read that format can no longer install in this repository.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `bun-init`: the release-age floor requirement is replaced by two, one for the floor and one for the Release-age exclusion rule.

## Impact

- `openspec/specs/bun-init/spec.md`, through this change's delta.
- `bunfig.toml`: one line. No exclusion is added.
- `GLOSSARY.md`: the definition of Release-age exclusion also covers a dependency that the fix needs.
- Not touched: `bun.lock`, `renovate.json`, the `renovate-config` spec, AGENTS.md and CLAUDE.md.
