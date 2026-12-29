# Capability: worktrunk-config

## Purpose

Manage worktrunk user configuration via chezmoi, including post-create hooks for automatic package manager detection and dependency installation in new worktrees.

## Requirements

### Requirement: Chezmoi-managed user config

A worktrunk user configuration file SHALL be managed by chezmoi at `dot_config/worktrunk/config.toml`, targeting `~/.config/worktrunk/config.toml`.

#### Scenario: Config applied on fresh machine

- **WHEN** the user runs `chezmoi apply`
- **THEN** `~/.config/worktrunk/config.toml` SHALL exist with the default configuration

### Requirement: Install-deps post-start hook with package manager detection

The user config SHALL define a `[post-start].install-deps` hook (`user:post-start:install-deps`) that detects the project's package manager by lockfile presence and runs the appropriate install command. A failed installation SHALL make the hook exit with the install command's nonzero status. Skipped installations SHALL exit zero without claiming installation success.

#### Scenario: Bun project

- **WHEN** a new worktree is created in a directory containing `bun.lock`
- **THEN** the `[post-start].install-deps` hook SHALL run `bun install`

#### Scenario: pnpm project

- **WHEN** a new worktree is created in a directory containing `pnpm-lock.yaml`
- **THEN** the `[post-start].install-deps` hook SHALL run `pnpm install`

#### Scenario: npm project

- **WHEN** a new worktree is created in a directory containing `package-lock.json`
- **THEN** the `[post-start].install-deps` hook SHALL run `npm install`

#### Scenario: Multiple lockfiles (precedence bun > pnpm > npm)

- **WHEN** a new worktree is created in a directory containing both `bun.lock` and `pnpm-lock.yaml`
- **THEN** the `[post-start].install-deps` hook SHALL run `bun install` and SHALL NOT run `pnpm install` or `npm install`

#### Scenario: pnpm takes precedence over npm

- **WHEN** the worktree contains `pnpm-lock.yaml` and `package-lock.json` but no `bun.lock`
- **THEN** the hook SHALL run only `pnpm install`

#### Scenario: No JS project

- **WHEN** a new worktree is created in a directory with no recognized lockfile
- **THEN** the `[post-start].install-deps` hook SHALL exit without error and emit detection and skip markers without attempting installation

#### Scenario: Selected package manager is unavailable

- **WHEN** the selected package manager is unavailable in the hook's effective PATH
- **THEN** the hook SHALL warn that installation was skipped and exit zero
- **AND** it SHALL NOT fall back to another package manager or emit `[install-deps] done`

#### Scenario: Install command fails

- **WHEN** any selected Bun, pnpm, or npm install command exits with a nonzero status
- **THEN** the hook SHALL return that status and log the package manager and exit status to stderr
- **AND** it SHALL NOT emit `[install-deps] done` or attempt another package manager

### Requirement: Pre-start hook copies gitignored files

The user config SHALL define a `[pre-start]` hook that runs `wt step copy-ignored` to copy whitelisted gitignored files from the primary worktree to the new worktree before any post-start hooks execute.

#### Scenario: Gitignored files copied before dependency installation

- **WHEN** a new worktree is created via worktrunk
- **THEN** `wt step copy-ignored` SHALL run before `[post-start].install-deps`, ensuring lockfiles and config files are available for dependency installation

#### Scenario: Pre-start hook defined in global config

- **WHEN** the user runs `chezmoi apply`
- **THEN** `~/.config/worktrunk/config.toml` SHALL contain a `[pre-start]` section with `copy = "wt step copy-ignored"`

#### Scenario: No .worktreeinclude in project

- **WHEN** a new worktree is created in a project without a `.worktreeinclude` file
- **THEN** `wt step copy-ignored` SHALL exit cleanly without error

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

### Requirement: LLM branch summaries enabled in list view

The user config SHALL pin the `wt list` layout with `[list].columns = ["branch", "working-diff", "branch-diff", "ci", "summary"]` so plain `wt list` and the `wt switch` picker display the branch, HEAD± working diffstat, main…± branch diffstat, CI status, and the LLM-generated summary (generated via the configured `[commit.generation].command`) on every invocation. Column identifiers are names, not display headers (`working-diff` renders "HEAD±", `branch-diff` renders "main…±").

#### Scenario: list shows branch summaries

- **GIVEN** the user has configured `[commit.generation].command`
- **WHEN** the user runs `wt list`
- **THEN** each branch row SHALL include an LLM-generated summary line

#### Scenario: list shows CI and diffstat columns

- **WHEN** the user runs `wt list`
- **THEN** each row SHALL include the working diffstat (HEAD±), the branch diffstat (main…±), and CI status columns

#### Scenario: switch picker shows summaries

- **WHEN** the user runs `wt switch` (interactive picker)
- **THEN** each candidate branch SHALL include the same LLM-generated summary alongside the branch name

### Requirement: The list presets are not set

Since worktrunk 0.63 an explicit `columns` list overrides the `full`/`summary` presets, so the config SHALL NOT also set `[list].full` or `[list].summary` (redundant).

#### Scenario: Config applied on fresh machine

- **WHEN** the user runs `chezmoi apply`
- **THEN** `~/.config/worktrunk/config.toml` SHALL contain `columns = ["branch", "working-diff", "branch-diff", "ci", "summary"]` under a `[list]` table and no `full` or `summary` keys

### Requirement: Switch picker uses delta as pager

The user config SHALL set `[switch.picker].pager = "delta --paging=never"` so the `wt switch` picker renders diffs through delta with the catppuccin theme already configured by the `delta-catppuccin` capability, instead of git's default pager.

#### Scenario: Picker renders diffs via delta

- **WHEN** the user opens the `wt switch` picker on a branch with uncommitted changes
- **THEN** diffs in the picker preview SHALL be rendered by delta (syntax highlighting, side-by-side or unified per delta config)

#### Scenario: Config applied on fresh machine

- **WHEN** the user runs `chezmoi apply`
- **THEN** `~/.config/worktrunk/config.toml` SHALL contain `pager = "delta --paging=never"` under a `[switch.picker]` table

### Requirement: Install-deps hook emits phased log markers

The post-start install-deps hook SHALL emit `[install-deps]` markers for detection, installation start when applicable, and outcome. `[install-deps] done` SHALL mean an install command succeeded; skips and failures SHALL have distinct messages. Output retrieved through `wt config state logs --format=json | jq`, filtered on `user:post-start:install-deps`, SHALL identify the active phase and outcome.

#### Scenario: Detection phase logged

- **WHEN** a new worktree is created
- **THEN** the install-deps hook log SHALL contain a line beginning with `[install-deps]` indicating the detection phase started

#### Scenario: Selected package manager logged

- **WHEN** the install-deps hook detects a lockfile (`bun.lock`, `pnpm-lock.yaml`, or `package-lock.json`) and its package manager is available
- **THEN** the log SHALL contain a `[install-deps]` line naming the detected package manager before `<pm> install` runs

#### Scenario: Completion logged

- **WHEN** the install command exits zero
- **THEN** the log SHALL contain `[install-deps] done` after the install output and the hook SHALL exit zero

#### Scenario: No-op project still emits markers

- **WHEN** a new worktree is created in a directory with no recognized lockfile
- **THEN** the log SHALL contain `[install-deps]` detection and skip markers, exiting with code zero
- **AND** the log SHALL NOT contain `[install-deps] done`

#### Scenario: Failure is distinguishable from completion

- **WHEN** an install command fails
- **THEN** the log SHALL contain a `[install-deps]` failure marker naming the package manager and its exit status
- **AND** the log SHALL NOT contain a success completion marker

### Requirement: User-defined wt aliases for daily operations

The user config SHALL define a `[aliases]` table with four entries: `wtlog`, `wtci`, `wtpr`, and `mc`.

#### Scenario: wtlog tails a named hook log

- **GIVEN** the user passes a hook identifier such as `user:post-start:install-deps`
- **WHEN** the user runs `wt wtlog <hook-id>`
- **THEN** the alias SHALL execute `tail -f` on the path obtained by querying `wt config state logs --format=json` and filtering the `hook_output[]` array for the entry whose composite `<source>:<hook_type>:<name>` equals the supplied id

#### Scenario: wtlog reports a clear error when the hook id is missing

- **WHEN** the user runs `wt wtlog` with no argument
- **THEN** the alias SHALL print `usage: wt wtlog <source:hook_type:name>` to stderr AND exit with a non-zero status without invoking `tail`

#### Scenario: wtlog reports a clear error when the hook id is unknown

- **GIVEN** the user passes a hook identifier that does not match any entry in `wt config state logs --format=json`
- **WHEN** the user runs `wt wtlog <hook-id>`
- **THEN** the alias SHALL print `hook log not found: <hook-id>` to stderr AND exit with a non-zero status without invoking `tail`

#### Scenario: wtci shows full branch + CI snapshot

- **WHEN** the user runs `wt wtci`
- **THEN** the alias SHALL execute `wt list --full --branches`

#### Scenario: wtpr opens the PR picker

- **WHEN** the user runs `wt wtpr`
- **THEN** the alias SHALL execute `wt switch --prs`, opening the picker with open pull requests and their live CI/review state

#### Scenario: mc opens editor for squash message

- **WHEN** the user runs `wt mc`
- **THEN** the alias SHALL execute `wt merge` with the environment variable `WORKTRUNK_COMMIT__GENERATION__COMMAND` set to a command that opens `$EDITOR` (falling back to `vi`) for the user to author the commit message
- **AND** the override SHALL apply only to that single invocation, leaving the global `[commit.generation].command` untouched

#### Scenario: Aliases present after chezmoi apply

- **WHEN** the user runs `chezmoi apply`
- **THEN** `~/.config/worktrunk/config.toml` SHALL contain a `[aliases]` table with keys `wtlog`, `wtci`, `wtpr`, and `mc`

#### Scenario: What each alias does

- **WHEN** the `[aliases]` table is read
- **THEN** `wtlog` tails the log file of a named hook by resolving its path through `wt config state logs --format=json | jq` filtering on `<source>:<hook_type>:<name>`
- **AND** `wtci` is a wrapper for `wt list --full --branches`
- **AND** `wtpr` is a wrapper for `wt switch --prs`, the worktrunk 0.63 picker mode listing open PRs with live CI/review state
- **AND** `mc` is a wrapper for `wt merge` that overrides `WORKTRUNK_COMMIT__GENERATION__COMMAND` so the squash message is composed in `$EDITOR` instead of via the configured Claude haiku command

### Requirement: Global pre-start save-base hook for Claude worktrees

The user config SHALL define a `[pre-start].save-base` hook that records the sync target worktree path to `.claude/.worktree-base` in the new worktree, but ONLY when a `.claude/` directory already exists in the new worktree. The hook SHALL be a no-op (exit 0) for any repository that does not use Claude Code.

#### Scenario: Non-Claude project unaffected

- **GIVEN** a repository without a `.claude/` directory
- **WHEN** the user runs `wt switch --create <branch>`
- **THEN** the hook SHALL exit cleanly without creating any file or printing an error

#### Scenario: Hook present in global config after chezmoi apply

- **WHEN** the user runs `chezmoi apply`
- **THEN** `~/.config/worktrunk/config.toml` SHALL contain a `[pre-start]` section with a `save-base` key that renders `{{ base_worktree_path | default(primary_worktree_path) }}` into `.claude/.worktree-base`, guarded by `[ -d .claude ]`

### Requirement: The save-base hook prefers the base worktree path

The `save-base` hook SHALL render `{{ base_worktree_path | default(primary_worktree_path) }}` so that operation-scoped `base_worktree_path` (defined on `--create`) is preferred when available — preserving stack propagation — and `primary_worktree_path` is used as fallback when `base_worktree_path` is undefined (e.g. `wt switch <existing-branch>`).

#### Scenario: Stacked branch records base worktree path

- **GIVEN** a Claude-enabled repository with worktree `feature-A`
- **WHEN** the user runs `wt switch --create feature-B --base feature-A`
- **THEN** `.claude/.worktree-base` in the `feature-B` worktree SHALL contain the absolute path of the `feature-A` worktree

#### Scenario: --create from default branch records primary path

- **GIVEN** a Claude-enabled repository
- **WHEN** the user runs `wt switch --create <branch>` without `--base`
- **THEN** `.claude/.worktree-base` SHALL contain the absolute path of the primary worktree (which equals `base_worktree_path` in this case)

#### Scenario: Switch to existing branch falls back to primary

- **GIVEN** a Claude-enabled repository and an existing local branch without a worktree
- **WHEN** the user runs `wt switch <branch>` (no `--create`)
- **THEN** the `save-base` hook SHALL succeed and `.claude/.worktree-base` SHALL contain the absolute path of the primary worktree
- **AND** the hook SHALL NOT fail with an undefined-value template error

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

### Requirement: List output schema is pinned

The worktrunk user config SHALL set an explicit `json-schema` value under `[list]`. Any explicit value closes the loop; the pinned value is a deliberate opt-in to the current schema rather than a forced choice.

#### Scenario: Config update finds nothing to migrate

- **WHEN** `wt config update` is run after `chezmoi apply`
- **THEN** it SHALL report no changes to make

### Requirement: The config update leaves no drift

`wt config update` SHALL find nothing to write. Worktrunk's `wt config update` writes the `json-schema` key into the user config whenever it is absent. Because the config is chezmoi-managed, that write is drift: the deployed file gains a key the source does not have, and the repo's standing invariant — that `wt config update` finds nothing to migrate — is broken.

#### Scenario: Deployed config matches source

- **WHEN** `wt config update` has been run and `chezmoi diff` follows
- **THEN** no difference SHALL be reported for the worktrunk config

### Requirement: Worktree location is pinned

The worktrunk user config SHALL set a top-level `worktree-path` template placing new worktrees in a sibling directory named after the repository.

Left unset, worktrunk uses its own default layout while Agent of Empires creates worktrees under a different one, so a single repository accumulates worktrees in two places at once. Pinning the location makes both agree. The setting affects only worktrees created after it lands; existing worktrees are unaffected.

#### Scenario: New worktree lands in the shared layout

- **WHEN** a worktree is created via `wt switch --create`
- **THEN** it SHALL be placed in the repository's sibling worktrees directory

#### Scenario: Existing worktrees are unaffected

- **WHEN** the setting is applied on a machine with worktrees already created under the previous default
- **THEN** those worktrees SHALL continue to function and SHALL NOT be relocated

### Requirement: Install-deps selects an installed project Node

For a recognized lockfile, the hook SHALL use an installed nvm Node matching the worktree root's numeric `.nvmrc` pin before resolving or running the package manager. It SHALL honor `NVM_DIR`, defaulting to `$HOME/.nvm`, and scope PATH changes to the hook and its children. It SHALL NOT source nvm or install Node versions. Missing or empty `.nvmrc` SHALL preserve ambient PATH; unresolved nonempty pins SHALL warn and preserve ambient PATH.

#### Scenario: Exact pin overrides ambient Node

- **GIVEN** ambient Node 24 and an installed nvm Node 22.21.0
- **WHEN** a pnpm worktree with strict `engines.node` set to 22.21.0 and `.nvmrc` containing `22.21.0` runs the hook
- **THEN** pnpm and its Node-based child processes SHALL resolve Node 22.21.0
- **AND** with otherwise valid dependencies and installation prerequisites, installation SHALL populate `node_modules` and exit zero

#### Scenario: Version formatting is normalized

- **WHEN** `.nvmrc` contains an exact numeric pin with an optional leading `v`, surrounding whitespace, CRLF, or no final newline
- **THEN** the hook SHALL select the same installed version as the plain numeric pin

#### Scenario: Major and minor pins choose the newest matching installation

- **WHEN** `.nvmrc` contains `22` or `22.21` and multiple matching installed versions exist
- **THEN** the hook SHALL select the highest matching numeric version with a usable `bin/node`
- **AND** it SHALL NOT select a different major or minor outside the requested prefix

#### Scenario: Custom and default nvm homes

- **WHEN** `NVM_DIR` is nonempty
- **THEN** installed versions SHALL be resolved from that directory
- **AND** when `NVM_DIR` is unset or empty, versions SHALL be resolved from `$HOME/.nvm`

#### Scenario: Missing or empty version file

- **WHEN** a worktree has no root `.nvmrc` or its contents are empty after trimming
- **THEN** the hook SHALL leave PATH unchanged and use the selected package manager as before
- **AND** it SHALL NOT search parent or child directories for another `.nvmrc`

#### Scenario: Unresolved pin uses ambient Node with a warning

- **WHEN** a nonempty pin has no usable installed numeric match, including unsupported aliases such as `lts/*`
- **THEN** the hook SHALL warn with the requested pin and state that ambient Node will be used
- **AND** it SHALL attempt the selected available package manager using unchanged PATH and report the install command's actual outcome

#### Scenario: Selected Node is visible in the log

- **WHEN** the hook activates a matching installed Node
- **THEN** the log SHALL contain a `[install-deps]` marker identifying the selected version before installation starts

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
