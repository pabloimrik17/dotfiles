## Why

`[step.copy-ignored].exclude` lists `.nx/`, which only matches when a repo ignores the whole `.nx` directory. Nx workspaces that ignore `.nx/cache` and `.nx/workspace-data` separately got both copied, so new worktrees inherited the primary checkout's daemon pointer and Nx refused to start. `*.tsbuildinfo` and `.eslintcache` were copied too and carried stale incremental state.

The spec required every exclude entry to end with `/`, which rules out the file patterns this fix needs. Worktrunk accepts any gitignore-style pattern.

## What Changes

- Exclude `.nx/cache/`, `.nx/workspace-data/`, `*.tsbuildinfo` and `.eslintcache`; keep `.nx/`.
- Spec: directory entries end with `/`, file entries do not.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `worktrunk-config`: the copy-ignored exclude list covers Nx state subdirectories and incremental build caches, and allows file patterns.

## Impact

`dot_config/worktrunk/config.toml` and the `worktrunk-config` spec.
