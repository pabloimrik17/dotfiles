# Spec Delta

## MODIFIED Requirements

### Requirement: Modern git defaults

The gitconfig SHALL include the following sections with the specified values:

- `[init] defaultBranch = main`
- `[push] default = current` and `autoSetupRemote = true`
- `[pull] rebase = false`
- `[fetch] prune = true` and `followRemoteHEAD = always`
- `[rerere] enabled = true`
- `[diff] colorMoved = default` and `algorithm = histogram`
- `[merge] conflictstyle = zdiff3`
- `[credential] helper = osxkeychain` (macOS) or `helper = cache` (Linux), selected via chezmoi OS conditional


#### Scenario: New repository init

- **WHEN** `git init` is run in a new directory
- **THEN** the default branch is named `main`

#### Scenario: Push new branch

- **WHEN** `git push` is run on a branch with no upstream
- **THEN** the remote tracking branch is automatically created without requiring `--set-upstream`

#### Scenario: Fetch prunes stale remotes

- **WHEN** `git fetch` is run
- **THEN** remote-tracking branches that no longer exist on the remote are automatically removed

#### Scenario: Rerere records conflict resolution

- **WHEN** a merge conflict is resolved and the same conflict appears again
- **THEN** git automatically applies the previously recorded resolution

#### Scenario: Fetch follows the remote's default branch

- **WHEN** a repository's default branch changes on the remote and `git fetch` is run with git ≥2.56
- **THEN** `refs/remotes/origin/HEAD` points at the new default branch, with no warning printed

### Requirement: Delta pager configuration

The gitconfig SHALL configure delta with:

- `[interactive] diffFilter = delta --color-only`
- `[delta] navigate = true`, `light = false`, `side-by-side = 140`, `line-numbers = true`

`side-by-side = 140` is a minimum width (delta ≥0.21): narrower terminals, such as split tmux panes
and tool previews, get the unified view.

#### Scenario: Git diff output

- **WHEN** `git diff` is run in a terminal at least 140 columns wide
- **THEN** output is rendered through delta with side-by-side view and line numbers

#### Scenario: Narrow terminal falls back to unified

- **WHEN** `git diff` is run in a terminal narrower than 140 columns
- **THEN** delta renders the unified view with line numbers instead of two cramped columns
