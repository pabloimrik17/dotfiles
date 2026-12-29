# Capability: tuicr-config

## Purpose

Managed tuicr configuration — theme, update policy, PR review defaults, reviewer identity, and the LLM-oriented comment types and export shape.

## Requirements

### Requirement: tuicr config.toml is managed by chezmoi

A chezmoi-managed `dot_config/tuicr/config.toml` SHALL deploy to `~/.config/tuicr/config.toml` (the XDG path tuicr reads). The file SHALL be static TOML — no host-specific values, no `.tmpl` suffix.

#### Scenario: Config deployed on chezmoi apply

- **WHEN** `chezmoi apply` runs
- **THEN** `~/.config/tuicr/config.toml` exists with the managed content

### Requirement: Catppuccin Mocha theme

The config SHALL set `theme = "catppuccin-mocha"` (bundled theme), matching the stack-wide Catppuccin Mocha theming.

#### Scenario: tuicr launches themed

- **WHEN** the user runs `tuicr` after `chezmoi apply`
- **THEN** the UI renders with the catppuccin-mocha theme

### Requirement: Update check disabled

The config SHALL set `no_update_check = true` to skip tuicr's startup update check (`:update` still checks on demand); `brew-upgrade-pinned tuicr` is the update path, under the `BREW_VERSIONS` freeze. `tuicr update` is not used: on a Homebrew install it runs `brew upgrade` for the formula named in the keg's receipt, which the brew pin refuses.

#### Scenario: No update prompt at startup

- **WHEN** the user runs `tuicr` while a newer release exists
- **THEN** tuicr does not perform its startup update check

### Requirement: PR review defaults

The config SHALL set `show_pr_checks = true` (CI check rollups visible in PR mode) and `username` to the user's GitHub handle (`pabloimrik17`) so local comments carry the right identity.

#### Scenario: PR opens with checks visible

- **WHEN** the user opens a PR via `tuicr pr <n>`
- **THEN** the CI check rollup is fetched and displayed

### Requirement: Side-by-side diff view

The config SHALL set `diff_view = "side-by-side"`, preserving the setting the unmanaged config carried before chezmoi took the file over. The value remains togglable at runtime with `:diff`.

#### Scenario: Diffs open side-by-side

- **WHEN** the user opens a review after `chezmoi apply`
- **THEN** the diff renders in side-by-side mode

### Requirement: LLM-oriented comment types

The config SHALL define `comment_types` with ids `issue`, `suggestion`, `question`, `nit`, and `praise`, each with a `definition` (emitted only in the export's `Comment types:` legend — tuicr's TUI never renders it) and a color drawn from the Catppuccin Mocha palette. The ids SHALL be self-describing in plain English: `tuicr review comments` emits only the `comment_type` string to an agent, never the `definition`, so the id alone must carry the intent.

#### Scenario: Comment type cycling offers the curated set

- **WHEN** the user creates a comment and cycles types with Tab
- **THEN** the five curated types are offered in order, followed by untyped

### Requirement: The comment types cover the tuicr buckets, issue first

`issue` SHALL be listed first, because tuicr uses the first configured type as the default for a new comment. The set covers the four buckets the tuicr agent skill documents (`issue`, `suggestion`, `note`, `praise`) via this mapping: `question` maps to `note`, and `nit` extends `suggestion`.

#### Scenario: Default comment type is issue

- **WHEN** the user creates a comment without pressing Tab
- **THEN** it is typed `issue`

### Requirement: Export intro tuned for agent handoff

The `[export]` section SHALL set an `intro` that addresses the review to an implementing agent (concise imperative, e.g. asking it to address the comments), so `--stdout` / clipboard exports remain usable without editing. This is the fallback path: the primary agent handoff is `tuicr review comments`, which the installed agent skill drives (see the `tuicr-skill-install` capability).

#### Scenario: Export carries the tuned intro

- **WHEN** the user exports a review via `y` or `--stdout`
- **THEN** the markdown carries the configured intro line right after the `## Session: <slug>` header

#### Scenario: CLI is preferred over export for agent handoff

- **WHEN** an agent needs the review feedback and a tuicr session is available
- **THEN** it reads structured comments via `tuicr review comments` rather than parsing an export block

### Requirement: The export states what each comment type asks for

The export intro SHALL state the action semantics of the comment types, since the export is the only route by which those definitions reach a consumer.

#### Scenario: An agent has only the export

- **WHEN** an agent receives an exported review and no tuicr session
- **THEN** the intro tells it what each comment type asks it to do

### Requirement: Export quotes the commented code

The `[export]` section SHALL set `code_context = true` (tuicr ≥0.30), so an agent reading an export
sees the commented code without opening the file.

#### Scenario: Export quotes the commented lines

- **WHEN** the user exports a review that has a line or range comment
- **THEN** the comment is followed by a `diff` code block with the commented lines and up to two diff lines either side

### Requirement: Long lines wrap in the diff view

The config SHALL set `wrap = true`, keeping the wrapping that tuicr applied by default before 0.29.
Since 0.29 the default is off, and a long line is cut at the panel edge. Wrapping stays togglable at
runtime with `:set wrap!`.

#### Scenario: Long line wraps in side-by-side view

- **WHEN** a diff line is wider than its side-by-side panel
- **THEN** the line continues on the next row instead of being cut at the panel edge

### Requirement: File tree compacts single-child folders

The config SHALL set `compact_folders = true` (tuicr ≥0.26), so a chain of folders that each hold
only one folder shows as one row in the file tree.

#### Scenario: Deep monorepo path takes one row

- **WHEN** the file tree shows a change under `packages/app/src/components/button/`, where each folder holds only the next one
- **THEN** the tree shows that chain as one row, `packages/app/src/components/button`, above its files

### Requirement: Whitespace-only changes are hidden where indentation carries no meaning

The config SHALL set `ignore_whitespace = "auto"` (tuicr ≥0.27). tuicr then ignores whitespace-only
changes in file types it lists by extension, such as TypeScript, JavaScript, JSON and Rust, and keeps
them in every other file, such as Python or YAML, where indentation is syntax.

#### Scenario: Reindented TypeScript shows only the real change

- **WHEN** a `.ts` file's diff reindents a block and changes one value
- **THEN** only the line with the changed value is marked as changed

#### Scenario: Indentation still shows where it matters

- **WHEN** a `.py` or `.yaml` file's diff changes only indentation
- **THEN** those lines are shown as changed
