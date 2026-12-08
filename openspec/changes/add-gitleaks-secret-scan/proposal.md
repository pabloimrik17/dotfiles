# Proposal

## Why

This repository is public and holds files that sit next to credentials: five age-encrypted secrets, shell configuration and MCP server definitions. Nothing looks for a credential before it reaches the remote. GitHub's push protection blocks only the provider tokens it recognises, and only at the push itself. On 2026-12-08 gitleaks 8.30.1 scanned the 389 commits on `main` in 0.3 s and found nothing; the 23 remote branches and the 259 pull request heads are clean too. A blocking Secret scan (beads:agentic-task-6c2p.107) therefore costs nothing to adopt today, and every unscanned commit makes it harder later. mise already pins osv-scanner, so gitleaks is pinned the same way.

## What Changes

- **gitleaks through mise.** `mise.toml` pins gitleaks 8.30.1 and `mise.lock` holds its download URL and checksum for Linux x64, macOS ARM64 and macOS x64.
- **A Secret scan that blocks from the first commit**, in three places:
    - **pre-commit** scans the staged changes after lint-staged has finished.
    - **pre-push** scans the commits no remote has yet, first and on every push. The osv-scanner block that follows stays report-only and runs only when the branch changes `bun.lock`.
    - **CI** scans the full history of the checked-out commit on every pull request and every push to `main`, as steps of the required `main` job of `ci.yml`. Its checkout becomes a full clone. No new job and no ruleset change.
- **BREAKING for contributors: mise is required for every commit and every push.** Today it is required only when a push changes `bun.lock`. Both hooks fail with a one-line install hint when mise is missing.
- **Inline allow comments are ignored.** Every Secret scan command carries `--ignore-gitleaks-allow`, the by-hand command in the README included, so an exception exists only in one of two files.
- **The two exception files exist from the start**, with no exception in them: `.gitleaks.toml` (it extends gitleaks' default rules and records each False positive as a rule-scoped pattern) and `.gitleaksignore` (it records each Revoked secret as a commit fingerprint).
- **A real credential is revoked and rotated.** It is never recorded as a False positive and history is never rewritten. The pull request that records a Revoked secret also removes the credential from the files and is merged as a squash merge, never as a rebase merge.
- **Pullfrog.** Its workflow runs `bun install` on the runner, which installs the hooks, so it gains the steps that install mise and gitleaks before the agent runs.
- **Docs.** The README section "Working on This Repository" documents the Secret scan and the new mise requirement. `GLOSSARY.md` gains **Secret scan**, **False positive** and **Revoked secret**.

**Out of scope:**

- Renovate configuration, SARIF upload and a scheduled Secret scan.
- Hooks in the chezmoi source directory under `~/.local/share/chezmoi`, where no hook runs today (the README drift is agentic-task-6c2p.111).
- The contents of the age-encrypted files, which the scan cannot read.
- zizmor, actionlint and any other tool.

## Capabilities

### New Capabilities

- `secret-scan`: which gitleaks and which configuration the Secret scan uses, what the CI run covers, that inline allow comments are ignored, which exception files exist, how a False positive and a Revoked secret are recorded, what happens to a real credential, and what the README documents.

### Modified Capabilities

- `git-hooks`: the pre-commit hook runs the Secret scan after lint-staged, the pre-push hook runs it first on every push, and mise is required for every commit and every push instead of only when a push changes `bun.lock`.
- `cve-gate`: on a pull request that the CVE gate skips, the `main` job no longer runs no scan at all: it runs the Secret scan and installs gitleaks, and still installs no osv-scanner.

## Impact

- New files: `.gitleaks.toml`, `.gitleaksignore`. Neither needs a `.chezmoiignore.tmpl` entry (see design.md, D2).
- Changed files: `mise.toml`, `mise.lock`, `.husky/pre-commit`, `.husky/pre-push`, `.github/workflows/ci.yml`, `.github/workflows/pullfrog.yml`, `README.md`, `GLOSSARY.md`.
- Every checkout where `bun install` has run needs mise 2026.10.0 or newer to commit, not only to push a lockfile change. The hooks install gitleaks on first use.
- The required `main` check now clones the full history and downloads gitleaks on every run.
- `ci.yml` is in the CVE gate's scope list, so the pull request of this change also runs the CVE gate.
- No package, `bun.lock` or ruleset change.
- Terms: Secret scan, False positive and Revoked secret, in the Tooling section of `GLOSSARY.md`.
