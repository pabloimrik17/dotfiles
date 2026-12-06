# Proposal

## Why

Group 4 (GitHub and worktrees) of the 2026-12 brew cycle (agentic-task-3x6d). gh 2.106.1 fixes 11
security advisories. The worktrunk Claude Code plugin follows upstream `main` and already calls
`wt config plugins claude hook`, which only exists from worktrunk 0.81, so `claude --worktree`
fails on both Macs today. worktrunk 0.83.0 fixes that, but 0.80 and 0.81 break three things we own:
monolab's pre-commit hook on a detached HEAD, the `sync-claude` hook under concurrent removal, and
`wt wtlog` with no argument.

## What Changes

- Upgrade on both hosts: gh 2.100.0 (Intel) and 2.101.0 (work Mac) → 2.106.1, worktrunk 0.77.0 →
  0.83.0. Both are source builds on the Intel Mac. The installed go 1.27.4 and rust 1.99.1 are
  enough, so the apply stops if brew wants to rebuild either.
- **BREAKING** worktrunk 0.80 squashes on a detached HEAD, so commit hooks see no branch. monolab's
  pre-commit runs `validate-branch-name` unguarded and exits 1. A monolab PR skips it when
  `git symbolic-ref -q HEAD` fails, as DATF already does, and merges before either host upgrades.
- **BREAKING** worktrunk 0.81 runs pre-remove hooks concurrently in `wt step prune`.
  `sync-claude` writes a fixed temp file in the base worktree, so two worktrees that share a base
  race. It gets a temp file of its own per run and a lock.
- **BREAKING** worktrunk 0.81 fails any template that prints an undefined value. `wt wtlog` with no
  argument fails before its usage line. `{{ args[0] }}` gets `| default("")`.
- One dotfiles PR after both hosts upgrade:
  - the gh and worktrunk rows of `BREW_VERSIONS`;
  - the `sync-claude` and `wtlog` fixes;
  - `.nx/cache/` and `.nx/workspace-data/` leave the copy-ignored excludes, once a check in an Nx
    repository shows `.nx/` alone keeps them out (worktrunk#4406, 0.81);
  - a `#:schema` first line in the worktrunk config, for editor completion;
  - the install script installs worktrunk's OpenCode plugin, so OpenCode worktrees go through
    worktrunk;
  - manual: recovering work from `refs/wt-backup/<branch>`, `wt merge --branch`, `wt switch -`,
    and corrected rows for `wt create`, `wt commit` and `wt cd`, which wt does not have.
- The worktrunk Claude Code plugin stays on upstream `main`.
- Beads: agentic-task-k7jc (DATF waits for pull request events with `gh event listen`; blocked
  until Event Streams is enabled for the account). agentic-task-4wv loses its gh-dash `b`/`B`
  item; those bindings were removed on 2026-10-02.
- Not adopted: gh expiring tokens (preview), experimental `wt switch --path`, and opening the
  `wt switch` picker without its preview.

## Capabilities

### New Capabilities

- `worktrunk-opencode-plugin`: the install script installs worktrunk's OpenCode plugin.

### Modified Capabilities

- `worktrunk-config`: `sync-claude` keeps every entry under concurrent removal; the copy-ignored
  excludes drop the `.nx/` subdirectories; the config declares its JSON schema.
- `worktrunk-claude-plugin`: the frozen worktrunk provides every subcommand the plugin's hooks
  call, so `claude --worktree` works.

## Impact

- dotfiles: `dot_config/worktrunk/config.toml`, `run_onchange_install-packages.sh.tmpl`,
  `.chezmoitemplates/brew-versions`, `docs/manual.html`, possibly `README.md`.
- monolab: `.husky/pre-commit`, PR to `develop` before either upgrade. Branches cut before it keep
  the unguarded hook until they rebase onto `develop`.
- Host config: `~/.config/opencode/plugins/worktrunk.ts` on both hosts, written by `wt`. On the
  work Mac, a system config at `/etc/xdg/worktrunk/config.toml` would stop being read.
- Intel Mac: two source builds, each needing 13 GiB free.
- DATF: no code change; it gains agentic-task-k7jc. agentic-task: k7jc created, 4wv edited.
  knowledge: no impact.
