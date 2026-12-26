## MODIFIED Requirements

### Requirement: Enter opens file in editor at matched line

The channel SHALL define an action triggered by Enter, in mode `execute`, that opens the selected file at the matched line without reading `$EDITOR`. When `SSH_CONNECTION` is unset or empty and `webstorm` is on `PATH`, it SHALL run `webstorm <worktree root> --line <N> <file>`, where the root is the file's git worktree, or `webstorm --line <N> <file>` when the file is outside a git repository.

#### Scenario: Enter opens editor at line

- **WHEN** `webstorm` is on `PATH`, `SSH_CONNECTION` is unset, tv runs in the worktree root `<root>`, and the user presses Enter on `src/main.rs:42:let x = 5`
- **THEN** tv exits and `webstorm <root> --line 42 <root>/src/main.rs` runs

#### Scenario: Worktree that is not open

- **WHEN** the selected file belongs to a worktree with no open WebStorm window while another project's window is open
- **THEN** WebStorm opens that worktree as a project and shows the file at the matched line in its window

#### Scenario: File outside a git repository

- **WHEN** `webstorm` is on `PATH`, `SSH_CONNECTION` is unset, the selected file is not in a git repository, and the user presses Enter on `notes.txt:7:todo`
- **THEN** `webstorm --line 7 <cwd>/notes.txt` runs, with no project argument

## ADDED Requirements

### Requirement: rg-edit falls back to vim

When `SSH_CONNECTION` is set and non-empty, or no `webstorm` command is on `PATH`, Enter SHALL run `vim +<N> <file>` instead of WebStorm. The channel SHALL NOT list `webstorm` in its `requirements`.

#### Scenario: Fallback without WebStorm

- **WHEN** no `webstorm` command is on `PATH` and the user presses Enter on `src/main.rs:42:let x = 5`
- **THEN** `vim +42 <cwd>/src/main.rs` runs

#### Scenario: Fallback over SSH

- **WHEN** `SSH_CONNECTION` is set, `webstorm` is on `PATH`, and the user presses Enter on `src/main.rs:42:let x = 5`
- **THEN** `vim +42 <cwd>/src/main.rs` runs

### Requirement: rg-edit passes one absolute path in zsh and sh

The Enter command SHALL resolve the selected file to an absolute path against the directory tv runs in and pass it as a single argument. It SHALL behave the same under `zsh -c` and `sh -c`.

#### Scenario: Path with spaces

- **WHEN** tv runs in `<cwd>` and the user presses Enter on `my dir/a file.ts:3:x`
- **THEN** the editor receives `<cwd>/my dir/a file.ts` as one argument, and line 3

#### Scenario: Same result in both shells

- **WHEN** the Enter command for the same entry runs once with `SHELL` set to zsh and once with `sh`
- **THEN** the editor receives the same arguments both times
