# Capability: git-hooks

## Purpose

Git hook management — Husky setup, pre-commit formatting via lint-staged, and commit-msg validation via commitlint.
## Requirements
### Requirement: Husky manages git hooks

The repo SHALL use Husky 9 for git hook management. The `.husky/` directory SHALL contain hook scripts.

#### Scenario: Husky directory exists

- **WHEN** the repo is set up (after `bun install`)
- **THEN** a `.husky/` directory exists with `pre-commit`, `commit-msg` and `pre-push` hook files

### Requirement: Pre-commit hook runs lint-staged

The pre-commit hook SHALL execute lint-staged to format staged files using oxfmt.

#### Scenario: Staged files are formatted on commit

- **WHEN** a developer runs `git commit`
- **THEN** the pre-commit hook executes `bunx lint-staged --config lint-staged.config.ts`
- **THEN** only staged files are passed through oxfmt

#### Scenario: Commit blocked if formatting fails

- **WHEN** lint-staged encounters an error (e.g., oxfmt exits non-zero)
- **THEN** the commit is aborted

### Requirement: lint-staged configuration

The repo SHALL have a `lint-staged.config.ts` file that wires oxfmt to all staged files and validates the Renovate config when it is staged.

#### Scenario: All files pass through oxfmt

- **WHEN** lint-staged runs
- **THEN** all staged files are processed by `oxfmt --no-error-on-unmatched-pattern`

#### Scenario: lint-staged config is TypeScript

- **WHEN** `lint-staged.config.ts` is inspected
- **THEN** it exports a configuration object using the `Configuration` type from `lint-staged` and the `satisfies` keyword

#### Scenario: Renovate config is validated when staged

- **WHEN** `renovate.json` is among the staged files and lint-staged runs
- **THEN** `renovate-config-validator` (pinned `renovate@<ver>`, via `bunx`) runs against `renovate.json`
- **AND** the commit is aborted if validation fails

#### Scenario: Renovate validation is scoped to renovate.json

- **WHEN** a commit stages files but does not touch `renovate.json`
- **THEN** the `renovate-config-validator` entry does not run

### Requirement: Commit-msg hook runs commitlint

The commit-msg hook SHALL execute commitlint to validate the commit message.

#### Scenario: Commit message is validated

- **WHEN** a developer runs `git commit`
- **THEN** the commit-msg hook executes `bunx commitlint --edit $1`

#### Scenario: Invalid commit message blocks commit

- **WHEN** a commit message does not conform to conventional commits format
- **THEN** the commit is aborted with a commitlint error

### Requirement: Hooks use bunx

Hook scripts SHALL use `bunx` to invoke JavaScript tools, consistent with Bun as the project runtime. Binaries pinned in `mise.toml` SHALL run through `mise x --`.

#### Scenario: Hook invocation uses bunx

- **WHEN** `.husky/pre-commit` and `.husky/commit-msg` are inspected
- **THEN** they use `bunx` (not `npx`, `pnpm exec`, or `node`)

#### Scenario: Pinned binary runs through mise

- **WHEN** `.husky/pre-push` is inspected
- **THEN** it runs osv-scanner as `mise x -- osv-scanner` and exports `MISE_EXEC_AUTO_INSTALL=true` and `MISE_AUTO_INSTALL=true` first

### Requirement: Pre-push reports advisories on lockfile changes

The pre-push hook SHALL scan `bun.lock` with `mise x -- osv-scanner scan source -L bun.lock --config osv-scanner.toml` only when `git diff origin/main...HEAD` shows a change to `bun.lock`. Findings and scanner errors SHALL NOT stop the push. mise SHALL be required only when the scan runs.

#### Scenario: Lockfile unchanged

- **WHEN** a branch pushes commits that do not change `bun.lock` against its merge base with `origin/main`
- **THEN** the hook runs no scan and does not need mise

#### Scenario: Branch only behind main

- **WHEN** `origin/main` changed `bun.lock` after the branch forked and the branch did not
- **THEN** the hook runs no scan

#### Scenario: Lockfile changed with findings

- **WHEN** the branch changes `bun.lock` and the scan reports advisories or exits with an error
- **THEN** the hook prints the findings and a line saying CI decides, and the push continues

#### Scenario: No origin/main

- **WHEN** `origin/main` does not exist locally
- **THEN** the hook prints that the comparison failed and the manual scan command, and the push continues

#### Scenario: mise missing

- **WHEN** the branch changes `bun.lock` and `mise` is not on PATH
- **THEN** the hook prints one line naming `brew install mise` and the push fails

#### Scenario: Same-named binary on PATH

- **WHEN** a different `osv-scanner` binary is earlier on PATH
- **THEN** the hook runs the version pinned in `mise.toml`, installing it on first use
