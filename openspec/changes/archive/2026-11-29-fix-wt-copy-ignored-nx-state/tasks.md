## 1. Exclude list

- [x] 1.1 Add `.nx/cache/`, `.nx/workspace-data/`, `*.tsbuildinfo` and `.eslintcache` to `[step.copy-ignored].exclude` in `dot_config/worktrunk/config.toml`; verify `wt step copy-ignored --dry-run` in an Nx monorepo no longer lists them.

## 2. Validate

- [x] 2.1 Run `openspec validate fix-wt-copy-ignored-nx-state --strict`, `bun run lint:oxfmt` and `bun test tests/worktrunk-install-deps.test.ts`; verify all pass.
