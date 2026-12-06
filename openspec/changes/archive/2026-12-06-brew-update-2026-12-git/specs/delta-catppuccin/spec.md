# Spec Delta

## RENAMED Requirements

- FROM: `### Requirement: A standalone delta config serves lazygit's diff renderer`
- TO: `### Requirement: lazygit renders diffs through delta with the user's gitconfig`

## MODIFIED Requirements

### Requirement: lazygit renders diffs through delta with the user's gitconfig

lazygit SHALL render diffs through delta reading the user's gitconfig, with `--side-by-side=false --navigate=false --paging=never` on the command line. The Catppuccin theme comes from the same `[include]` the terminal uses, so the dotfiles SHALL NOT keep a separate delta config for lazygit.

lazygit does not inherit the git pager, and side-by-side and navigate do not suit its panel. Since delta 0.21 a flag can turn off a switch that gitconfig turns on; `--no-gitconfig` would drop the theme.

The renderer SHALL be declared under lazygit's current key name. Writing the superseded key name triggers lazygit's config migration, which rewrites the whole chezmoi-managed file — the drift hazard this repo already guards against elsewhere.

#### Scenario: lazygit renders diffs through delta

- **WHEN** the user opens a diff in lazygit
- **THEN** it SHALL be rendered by delta with the Catppuccin Mocha theme and 24-bit colour

#### Scenario: Terminal git diff is unaffected

- **WHEN** the user runs `git diff` in a terminal
- **THEN** its output SHALL be unchanged by lazygit's renderer flags, which apply only to lazygit's own delta invocation

#### Scenario: No config migration is triggered

- **WHEN** lazygit starts with the managed config
- **AND** `chezmoi status` is run afterwards
- **THEN** the lazygit config file SHALL be unmodified

#### Scenario: Single renderer means no cycling affordance

- **WHEN** exactly one diff renderer is configured
- **THEN** lazygit SHALL NOT bind a renderer-cycling key, and no keybinding entry is required in the managed config

#### Scenario: Focused diff keeps delta's rendering

- **WHEN** the user focuses a diff in lazygit ≥0.66 to stage lines, with delta ≥0.20
- **THEN** the focused view keeps delta's Catppuccin rendering instead of falling back to a raw git diff

#### Scenario: No lazygit-only delta file remains

- **WHEN** `chezmoi apply` has run on a host that had the old standalone file
- **THEN** `~/.config/delta/lazygit.gitconfig` does not exist
