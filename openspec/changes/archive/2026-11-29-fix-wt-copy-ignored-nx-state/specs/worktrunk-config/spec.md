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
- **THEN** the reported `[step.copy-ignored].exclude` list SHALL include `.nx/cache/` and `.nx/workspace-data/` alongside `.nx/`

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
