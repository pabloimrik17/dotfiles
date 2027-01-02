# Capability: bun-init

## Purpose

Bun-based project initialization — package.json structure, lockfile management, prepare scripts, formatting scripts, and devDependencies.

## Requirements

### Requirement: Bun-initialized project

The repo SHALL have a `package.json` at root with `"type": "module"` and Bun as the JavaScript runtime. The `bun.lock` file SHALL be tracked in git.

#### Scenario: package.json exists with correct structure

- **WHEN** the repo is cloned
- **THEN** `package.json` exists at root with `"type": "module"`, a `"name"` field, and a `"private": true` field

#### Scenario: bun.lock is tracked

- **WHEN** `bun install` is run
- **THEN** `bun.lock` is generated and tracked in version control (not in `.gitignore`)

#### Scenario: node_modules is ignored

- **WHEN** `bun install` is run
- **THEN** `node_modules/` is listed in `.gitignore` and not tracked

### Requirement: Prepare script installs hooks

The `package.json` SHALL include a `"prepare"` script that runs `husky` to set up git hooks on install.

#### Scenario: Hooks installed on bun install

- **WHEN** a developer runs `bun install`
- **THEN** the `prepare` script executes `husky` and git hooks are configured in `.husky/`

### Requirement: Formatting scripts

The `package.json` SHALL include `"lint:oxfmt"` and `"lint:oxfmt:fix"` scripts.

#### Scenario: Check formatting without writing

- **WHEN** `bun run lint:oxfmt` is executed
- **THEN** oxfmt runs in check mode (`oxfmt --check`) and exits non-zero if files are unformatted

#### Scenario: Fix formatting

- **WHEN** `bun run lint:oxfmt:fix` is executed
- **THEN** oxfmt formats all supported files in-place

### Requirement: DevDependencies

The `package.json` SHALL declare all tooling as `devDependencies`: `oxfmt`, `husky`, `lint-staged`, `@commitlint/cli`, `@commitlint/config-conventional`, `@commitlint/types`, and `@types/bun`.

#### Scenario: All tools are dev dependencies

- **WHEN** `package.json` is inspected
- **THEN** the `devDependencies` object contains `oxfmt`, `husky`, `lint-staged`, `@commitlint/cli`, `@commitlint/config-conventional`, `@commitlint/types`, and `@types/bun`

### Requirement: Dependency lifecycle trust is explicit

`package.json` SHALL declare only dependencies whose installation lifecycle scripts are required for repository tooling in `trustedDependencies`, using an empty array when none are needed. When the list is empty, `bun.lock` SHALL record `"trustedDependencies": []` as well.

#### Scenario: No dependency install scripts are required

- **WHEN** the locked dependency script inventory and tool smoke checks show no required dependency lifecycle scripts
- **THEN** the explicit trust list is empty
- **AND** formatting, linting, and commit tooling remain usable

#### Scenario: A dependency script is necessary

- **WHEN** a required tool cannot work without its dependency installation script
- **THEN** only the justified dependency is trusted and the reason is recorded

### Requirement: Dependency trust is verified with a clean install

The project-level Husky prepare script SHALL remain enabled. Dependency trust SHALL be verified with the pinned Bun version and a clean frozen-lockfile installation that confirms dependency lifecycle scripts remain blocked while the root `prepare` script remains enabled.

#### Scenario: A clean frozen-lockfile installation

- **WHEN** a clean frozen-lockfile installation runs with the pinned Bun version
- **THEN** dependency lifecycle scripts remain blocked
- **AND** the root `prepare` script remains enabled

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
