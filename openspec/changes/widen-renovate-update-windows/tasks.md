# Tasks

## 1. Renovate config

- [x] 1.1 In `renovate.json`, add `branchConcurrentLimit: 20` and `vulnerabilityAlerts.branchConcurrentLimit: 0`, and set the patch, minor and major schedules to `* * 1-7 * *`, `* * 8-14 */2 *` and `* * 15-21 */3 *`; verify that `git diff renovate.json` shows no other change.
- [x] 1.2 Read the bot's version from the `renovate-debug` blob of the latest Renovate PR and run `renovate-config-validator --strict --no-global` with it; verify it exits 0.
- [x] 1.3 Run the pinned validator as CI does, and `bun test`; verify both pass.

## 2. Repository state

- [x] 2.1 Search `README.md`, `docs/manual.html` and `openspec/specs/` for Renovate schedules or limits; verify that none contradicts the new values.
- [x] 2.2 List the `renovate/*` branches; delete only one that has no open PR, no human commits and that Renovate does not need. Verify the result in the task's notes, with the reason for any branch kept without a PR.
- [x] 2.3 Record on the task any divergence from the policy and its reason, or that there is none.
