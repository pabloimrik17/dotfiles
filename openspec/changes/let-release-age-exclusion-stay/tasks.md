## 1. Release-age floor

- [ ] 1.1 In `bunfig.toml`, replace `minimumReleaseAge = 86400` with `minimumReleaseAge = "1d"` and add no `minimumReleaseAgeExcludes`; verify that `git diff -- bunfig.toml` shows only that line
- [ ] 1.2 With the Bun version of `.bun-version` and no existing `node_modules`, run `bun install --frozen-lockfile`; verify that it exits 0 and that `git status --porcelain bun.lock` prints nothing

## 2. Integration checks

- [ ] 2.1 With the OpenSpec version that `.github/workflows/ci.yml` uses, run `validate --all --strict`; verify that it exits 0
- [ ] 2.2 Read the floor and exclusion requirements of the `bun-init` delta beside `bunfig.toml`; verify that both say `"1d"`, that neither requirement contradicts the other, and that no follow-up task is required
