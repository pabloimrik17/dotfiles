## ADDED Requirements

### Requirement: Config declares its JSON schema

The first line of the worktrunk user config SHALL be `#:schema https://worktrunk.dev/schema/user-config.json`, so editors that read TOML schema directives (Taplo, Tombi) complete and check its keys. worktrunk reads the line as a comment.

#### Scenario: Schema line deployed

- **WHEN** the user runs `chezmoi apply`
- **THEN** the first line of `~/.config/worktrunk/config.toml` SHALL be `#:schema https://worktrunk.dev/schema/user-config.json`

#### Scenario: worktrunk ignores the schema line

- **WHEN** `wt config show` is executed
- **THEN** it SHALL report no config warning or error

### Requirement: sync-claude serializes merges into one base worktree

Removals that share a base worktree can run at the same time: `wt step prune` runs pre-remove hooks concurrently. The `sync-claude` hook SHALL hold a lock on the base worktree's settings from reading them to replacing them, and SHALL release it on every exit the shell can trap. A run killed outright leaves the lock behind; later runs SHALL then warn and name it. A lock not taken within a bounded wait SHALL count as a merge failure.

#### Scenario: Concurrent removals sharing a base keep every entry

- **GIVEN** two worktrees created from the same base worktree, each with a different new entry in `permissions.allow`
- **WHEN** both are removed at the same time, as `wt step prune` does
- **THEN** the base worktree's `.claude/settings.local.json` SHALL contain both entries
- **AND** no temporary or lock file SHALL remain in the base worktree's `.claude/`

#### Scenario: Lock not taken in time

- **GIVEN** another run holds the lock past the bounded wait
- **WHEN** the hook gives up waiting
- **THEN** it SHALL print a warning to stderr and exit 0, leaving the base worktree's settings unchanged

## MODIFIED Requirements

### Requirement: Copy-ignored exclude list for regenerable directories

The user config SHALL define a `[step.copy-ignored]` section with an `exclude` list that prevents `wt step copy-ignored` from copying regenerable or path-sensitive paths into new worktrees. The list SHALL cover Node packages, framework, Nx, bundler, transpiler and incremental build caches, build outputs, test and coverage artifacts, Python caches and venvs, and mutation testing artifacts. Directory entries SHALL end with `/`; file entries SHALL NOT.

#### Scenario: Exclude block present after chezmoi apply

- **WHEN** the user runs `chezmoi apply`
- **THEN** `~/.config/worktrunk/config.toml` SHALL contain a `[step.copy-ignored]` section with a non-empty `exclude` array

#### Scenario: Exclude list covers Node package directories

- **WHEN** `wt config show` is executed
- **THEN** the reported `[step.copy-ignored].exclude` list SHALL include `node_modules/`

#### Scenario: Exclude list covers framework build caches

- **WHEN** `wt config show` is executed
- **THEN** the reported `[step.copy-ignored].exclude` list SHALL include `.next/`, `.nx/`, `.turbo/`, and `.expo/`

#### Scenario: Exclude list covers Nx state subdirectories

- **WHEN** `wt config show` is executed
- **THEN** the reported `[step.copy-ignored].exclude` list SHALL include `.nx/`, which also covers `.nx/cache/` and `.nx/workspace-data/` when a `.gitignore` lists them as separate entries
- **AND** the list SHALL NOT include `.nx/cache/` or `.nx/workspace-data/` as entries of their own

#### Scenario: Exclude list covers bundler and transpiler caches

- **WHEN** `wt config show` is executed
- **THEN** the reported `[step.copy-ignored].exclude` list SHALL include `.cache/`, `.parcel-cache/`, `.vite/`, and `.swc/`

#### Scenario: Exclude list covers incremental build caches

- **WHEN** `wt config show` is executed
- **THEN** the reported `[step.copy-ignored].exclude` list SHALL include `*.tsbuildinfo` and `.eslintcache`

#### Scenario: Exclude list covers generic build outputs

- **WHEN** `wt config show` is executed
- **THEN** the reported `[step.copy-ignored].exclude` list SHALL include `dist/`, `build/`, `out/`, and `storybook-static/`

#### Scenario: Exclude list covers test and coverage artifacts

- **WHEN** `wt config show` is executed
- **THEN** the reported `[step.copy-ignored].exclude` list SHALL include `coverage/`, `.nyc_output/`, `htmlcov/`, `playwright-report/`, and `test-results/`

#### Scenario: Exclude list covers Python tool caches and venvs

- **WHEN** `wt config show` is executed
- **THEN** the reported `[step.copy-ignored].exclude` list SHALL include `__pycache__/`, `.pytest_cache/`, `.mypy_cache/`, `.ruff_cache/`, `.venv/`, and `venv/`

#### Scenario: Exclude list covers mutation testing artifacts

- **WHEN** `wt config show` is executed
- **THEN** the reported `[step.copy-ignored].exclude` list SHALL include `.stryker-tmp/`

#### Scenario: JetBrains project state is not excluded

- **WHEN** `wt config show` is executed
- **THEN** the reported `[step.copy-ignored].exclude` list SHALL NOT include `.idea/`

#### Scenario: CocoaPods directory is not excluded

- **WHEN** `wt config show` is executed
- **THEN** the reported `[step.copy-ignored].exclude` list SHALL NOT include `ios/Pods/`

#### Scenario: node_modules not copied into new worktree

- **GIVEN** a Node project with `node_modules/` populated in the primary worktree
- **WHEN** the user runs `wt switch --create <branch>`
- **THEN** the new worktree SHALL NOT contain a `node_modules/` directory copied from the primary worktree before `[post-start].install-deps` runs
- **AND** the `[post-start].install-deps` hook SHALL still install dependencies successfully

#### Scenario: Framework build caches not copied into new worktree

- **GIVEN** a Node project with `.next/` and `.nx/` populated in the primary worktree
- **WHEN** the user runs `wt switch --create <branch>`
- **THEN** the new worktree SHALL NOT contain `.next/` or `.nx/` copied from the primary worktree

#### Scenario: Mutation testing artifacts not copied into new worktree

- **GIVEN** a project with `.stryker-tmp/` populated in the primary worktree (e.g. monolab after a `nx run-many --target=mutation:test`)
- **WHEN** the user runs `wt switch --create <branch>`
- **THEN** the new worktree SHALL NOT contain `.stryker-tmp/` copied from the primary worktree

#### Scenario: Nx daemon state not copied into new worktree

- **GIVEN** an Nx workspace whose `.gitignore` lists `.nx/cache` and `.nx/workspace-data` as separate entries, both populated in the primary worktree
- **WHEN** the user runs `wt switch --create <branch>`
- **THEN** the new worktree SHALL NOT contain `.nx/cache/` or `.nx/workspace-data/` copied from the primary worktree

### Requirement: Global pre-remove sync-claude hook merges Claude permissions back to base worktree

The user config SHALL define a `[pre-remove].sync-claude` hook. When the removed worktree has `.claude/settings.local.json` and a `.claude/.worktree-base` naming an existing base worktree, the hook SHALL deep-merge that file into the base's copy, unioning `permissions.allow` and `permissions.deny` (worktree values win on conflicts), and write it atomically: a temporary file unique to the run, then `mv`. Any failure SHALL be logged to stderr and exit 0, so removal is never blocked.

#### Scenario: Approvals merged on remove

- **GIVEN** a worktree where Claude has appended new entries to `permissions.allow` in `.claude/settings.local.json`
- **AND** the base worktree has its own `.claude/settings.local.json`
- **WHEN** the user runs `wt remove <branch>`
- **THEN** the base worktree's `.claude/settings.local.json` SHALL contain the union of both files' `permissions.allow` arrays, deduplicated, with no entries lost from either side

#### Scenario: First-time copy when base has no settings

- **GIVEN** a worktree with `.claude/settings.local.json` populated
- **AND** the base worktree has no `.claude/settings.local.json`
- **WHEN** the user runs `wt remove <branch>`
- **THEN** the worktree's `.claude/settings.local.json` SHALL be copied to the base worktree's `.claude/settings.local.json`, creating `.claude/` in the base if it does not exist

#### Scenario: Missing base path is silently skipped

- **GIVEN** a worktree without `.claude/.worktree-base`
- **WHEN** the user runs `wt remove <branch>`
- **THEN** the `sync-claude` hook SHALL exit 0 without writing anything to the base worktree
- **AND** worktree removal SHALL proceed normally

#### Scenario: Missing settings file is silently skipped

- **GIVEN** a worktree with `.claude/.worktree-base` present but no `.claude/settings.local.json`
- **WHEN** the user runs `wt remove <branch>`
- **THEN** the `sync-claude` hook SHALL exit 0 without writing anything to the base worktree

#### Scenario: Disappeared base worktree is silently skipped

- **GIVEN** a worktree whose `.claude/.worktree-base` references a directory that no longer exists
- **WHEN** the user runs `wt remove <branch>`
- **THEN** the `sync-claude` hook SHALL exit 0 without error
- **AND** worktree removal SHALL proceed normally

#### Scenario: Merge failure does not block remove

- **WHEN** the merge command fails for any reason (e.g., jq missing, malformed JSON, disk full)
- **THEN** the `sync-claude` hook SHALL print a warning to stderr and exit 0 so worktree removal proceeds

#### Scenario: Hook present in global config after chezmoi apply

- **WHEN** the user runs `chezmoi apply`
- **THEN** `~/.config/worktrunk/config.toml` SHALL contain a `[pre-remove]` section that includes a `sync-claude` key whose body performs the guarded jq deep-merge described above
