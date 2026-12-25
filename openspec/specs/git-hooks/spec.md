# Capability: git-hooks

## Purpose

Git hook management with Husky: the pre-commit hook formats staged files via lint-staged and runs the Secret scan on them, the commit-msg hook validates messages via commitlint, and the pre-push hook reports advisories on lockfile changes and runs the Secret scan on outgoing commits. The hooks require mise.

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

The repo SHALL have a `lint-staged.config.ts` file that wires oxfmt to all staged files, validates the Renovate config when it is staged, and runs the Workflow lint and the Workflow audit on staged workflow files after oxfmt has written them.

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

#### Scenario: Staged workflow is checked after formatting

- **WHEN** a staged file's path relative to the repository root matches `^\.github\/workflows\/[^/]+\.ya?ml$` and lint-staged runs
- **THEN** `mise x -- zizmor --offline` and `mise x -- actionlint -shellcheck= -pyflakes=` run on that file after oxfmt has finished writing the staged files
- **AND** the commit is aborted if either reports a finding

#### Scenario: Workflow checks are scoped to workflow files

- **WHEN** a commit stages no file under `.github/workflows/` ending in `.yml` or `.yaml`
- **THEN** neither the Workflow lint nor the Workflow audit runs

### Requirement: Commit-msg hook runs commitlint

The commit-msg hook SHALL execute commitlint to validate the commit message.

#### Scenario: Commit message is validated

- **WHEN** a developer runs `git commit`
- **THEN** the commit-msg hook executes `bunx commitlint --edit $1`

#### Scenario: Invalid commit message blocks commit

- **WHEN** a commit message does not conform to conventional commits format
- **THEN** the commit is aborted with a commitlint error

### Requirement: Hooks use bunx

Hook scripts SHALL use `bunx` to invoke JavaScript tools. The pre-commit and pre-push hooks SHALL run `mise install` in locked mode, then `mise lock --check` over every lock platform, and invoke the path returned by `mise which gitleaks`. A failed install, check or lookup SHALL stop the hook before the scan. The pre-push hook SHALL run osv-scanner from the path `mise which osv-scanner` returns; tools lint-staged starts SHALL run through `mise x --`.

#### Scenario: Hook invocation uses bunx

- **WHEN** `.husky/pre-commit` and `.husky/commit-msg` are inspected
- **THEN** they use `bunx` (not `npx`, `pnpm exec`, or `node`)

#### Scenario: Pinned binary runs through mise

- **WHEN** `.husky/pre-commit` and `.husky/pre-push` are inspected
- **THEN** both run the Gitleaks binary returned by `mise which gitleaks` after the install and the lock check
- **AND** `.husky/pre-push` runs the osv-scanner binary returned by `mise which osv-scanner`

#### Scenario: Clone that mise does not trust yet

- **WHEN** a developer commits or pushes from a fresh clone without having run `mise trust`
- **THEN** the hook installs the tools, checks `mise.lock` and runs Gitleaks

### Requirement: Pre-push reports advisories on lockfile changes

After the Secret scan, the pre-push hook SHALL scan `bun.lock` with the pinned osv-scanner and `osv-scanner.toml` only when `git diff origin/main...HEAD` shows a change to `bun.lock`. Findings, scanner errors and a failed lookup of osv-scanner SHALL NOT stop the push. mise SHALL be required for every push, whether or not this scan runs.

#### Scenario: Lockfile unchanged

- **WHEN** a branch pushes commits that do not change `bun.lock` against its merge base with `origin/main`
- **THEN** the hook runs no osv-scanner scan
- **AND** it still needs mise, for the Secret scan

#### Scenario: Branch only behind main

- **WHEN** `origin/main` changed `bun.lock` after the branch forked and the branch did not
- **THEN** the hook runs no osv-scanner scan

#### Scenario: Lockfile changed with findings

- **WHEN** the branch changes `bun.lock` and the osv-scanner scan reports advisories or exits with an error
- **THEN** the hook prints the scanner's output and a line saying the push continues, and the push continues

#### Scenario: No origin/main

- **WHEN** `origin/main` does not exist locally
- **THEN** the hook prints that the comparison failed and osv-scanner is skipped, and the push continues

#### Scenario: mise missing

- **WHEN** `mise` is not on PATH, whether or not the branch changes `bun.lock`
- **THEN** the hook prints one line with the mise install page and the push fails

#### Scenario: Same-named binary on PATH

- **WHEN** a different `osv-scanner` or `gitleaks` binary is earlier on PATH
- **THEN** the hook runs the version pinned in `mise.toml`, installing it on first use

### Requirement: Pre-commit blocks staged secrets

The pre-commit hook SHALL run the Secret scan on the staged changes after lint-staged has finished, and SHALL block the commit when it finds a match.

#### Scenario: Staged fake secret

- **WHEN** a developer stages a file that adds a fake credential and commits
- **THEN** the commit is blocked
- **AND** the hook prints the redacted finding

#### Scenario: Fix written by lint-staged

- **WHEN** lint-staged rewrites a staged file
- **THEN** the Secret scan reads the staged content as lint-staged left it

#### Scenario: Clean commit

- **WHEN** the staged changes add no match
- **THEN** the Secret scan passes and the commit proceeds

### Requirement: Pre-push blocks secrets in outgoing commits

The pre-push hook SHALL run the Secret scan first, on every push, on every commit reachable from `HEAD` that no remote-tracking branch contains, including the changes a two-parent merge commit makes while resolving conflicts, and SHALL block the push when it finds a match.

#### Scenario: Secret in a pushed commit

- **WHEN** a developer pushes a commit that adds a credential, for example one committed with `--no-verify`
- **THEN** the push is blocked

#### Scenario: Secret added in a merge resolution

- **WHEN** a merge commit adds a credential that neither parent had
- **THEN** the push is blocked

#### Scenario: Commits already on the remote

- **WHEN** every commit reachable from `HEAD` is already on a remote-tracking branch
- **THEN** the Secret scan finds nothing to scan and the push proceeds

#### Scenario: Push that does not change the lockfile

- **WHEN** a branch pushes commits that do not change `bun.lock`
- **THEN** the Secret scan still runs on them

### Requirement: The hooks require mise

The pre-commit and pre-push hooks SHALL fail with a single line telling the developer to install mise when mise is missing, on every commit and every push. An agent workflow that commits SHALL install mise and gitleaks before the agent runs.

#### Scenario: Commit without mise

- **WHEN** a developer without mise commits
- **THEN** the commit is blocked with a one-line hint linking the mise install page

#### Scenario: Push without mise

- **WHEN** a developer without mise pushes
- **THEN** the push is blocked with a one-line hint linking the mise install page

#### Scenario: Agent workflow commits

- **WHEN** the agent of `pullfrog.yml` commits on its runner, where `bun install` has installed the hooks
- **THEN** mise and the pinned gitleaks are already installed, and the pre-commit hook runs the Secret scan
