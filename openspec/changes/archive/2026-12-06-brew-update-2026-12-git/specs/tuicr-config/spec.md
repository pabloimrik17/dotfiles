# Spec Delta

## MODIFIED Requirements

### Requirement: Update check disabled

The config SHALL set `no_update_check = true` to skip tuicr's startup update check (`:update` still checks on demand); `brew-upgrade-pinned tuicr` is the update path, under the `BREW_VERSIONS` freeze. `tuicr update` is not used: on a Homebrew install it runs `brew upgrade` for the formula named in the keg's receipt, which the brew pin refuses.

#### Scenario: No update prompt at startup

- **WHEN** the user runs `tuicr` while a newer release exists
- **THEN** tuicr does not perform its startup update check

## ADDED Requirements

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
