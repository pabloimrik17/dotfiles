# Spec Delta

## REMOVED Requirements

### Requirement: Bun applies a repository release-age floor

**Reason**: One of its scenarios, "Emergency exception is temporary", becomes false, and OpenSpec does not let a modified requirement drop a scenario.
**Migration**: "Bun enforces a release-age floor on project installs" keeps the floor, and "Release-age exclusions are limited to exploited critical vulnerabilities" replaces the exclusion rule.

## ADDED Requirements

### Requirement: Bun enforces a release-age floor on project installs

Repository-local `bunfig.toml` SHALL set `[install].minimumReleaseAge` to `"1d"`. Installs in this project SHALL apply this floor to new resolution of direct and transitive packages with publication timestamps, except versions listed as a Release-age exclusion. The floor does not cover `bunx`. Existing locked versions SHALL remain unchanged by this policy. Routine Renovate major/minor and patch ages SHALL be at least the Bun floor.

#### Scenario: New version is too young

- **WHEN** an install in this project resolves a version that was published less than one day ago and is not a Release-age exclusion
- **THEN** that version is rejected by the age policy

#### Scenario: Locked installation remains reproducible

- **WHEN** the pinned Bun version performs a clean frozen-lockfile installation
- **THEN** existing locked versions install without a dependency upgrade or lockfile rewrite

### Requirement: Release-age exclusions are limited to exploited critical vulnerabilities

A Release-age exclusion SHALL be an exact `name@version` in `[install].minimumReleaseAgeExcludes` of `bunfig.toml`, added only to install the fix for an actively exploited CRITICAL vulnerability. The pull request that adds it SHALL name the advisory, and the person SHALL approve it. The exclusion MAY stay. Whoever next changes dependencies MAY remove it once the version is a day old. No follow-up task is required.

#### Scenario: A young fix is excluded

- **WHEN** the fix for an actively exploited CRITICAL vulnerability is less than one day old
- **THEN** a pull request may add its exact `name@version` as a Release-age exclusion
- **AND** that pull request names the advisory and is approved by the person

#### Scenario: The fix needs a young dependency

- **WHEN** installing the fix also requires a dependency version that is less than one day old
- **THEN** that exact `name@version` may be a Release-age exclusion under the same advisory

#### Scenario: Another version of an excluded package

- **WHEN** an install resolves a version less than one day old of a package whose Release-age exclusion names a different version
- **THEN** that version is rejected by the age policy

#### Scenario: The excluded version is a day old

- **WHEN** an excluded version has become at least one day old
- **THEN** its Release-age exclusion may stay in `bunfig.toml`, with no follow-up task to remove it
