# Proposal

## Why

Nothing checks the CI workflows themselves. A mistyped expression or action input shows up only when the workflow runs. Nothing flags a workflow that could be abused either: a token with more rights than its jobs need, untrusted text expanded into a shell command, or a git credential left on disk for third-party code to read. Every action is pinned to a commit SHA today, but only review keeps it that way.

On 2026-12-09, actionlint 1.7.12 and zizmor 1.32.0 were run over the five workflows and the composite action:

- actionlint: 0 findings, with and without shellcheck 0.11.0.
- zizmor: 2 findings, the same offline and online: `self-repository` (low) on both `uses: ./.github/actions/osv-scan`.

Both can be fixed in the same pull request, so both checks can block from the first commit. mise already pins gitleaks and osv-scanner, so the new tools can be pinned the same way.

## What Changes

- Pin zizmor 1.32.0, actionlint 1.7.12 (`aqua:rhysd/actionlint`) and shellcheck 0.11.0 in `mise.toml`, with their checksums in `mise.lock`.
- Add a Workflow lint (actionlint) and a Workflow audit (zizmor). Both block from the first commit:
    - **pre-commit**: through lint-staged, on staged workflow files only, after oxfmt has written them. zizmor runs offline. actionlint runs without shellcheck, because actionlint 1.7.12 can hang when it calls shellcheck on Apple Silicon Macs.
    - **CI**: new steps in the required `main` job of `ci.yml`, on every pull request and every push to `main`. They run actionlint with shellcheck and zizmor with the GitHub API (online audits). Findings show as annotations of the run; the gate uploads no SARIF.
- Add a daily report: a new workflow `workflow-audit.yml` ("Workflow audit report") runs the Workflow audit once a day and on manual dispatch, uploads its findings as SARIF to the Security tab, and fails only when zizmor itself fails. The repository is public, so the Security tab is free to use. It is a view only: dismissing an alert there accepts nothing.
- Fix the baseline: both `uses: ./.github/actions/osv-scan` (in `ci.yml` and `cve-scan.yml`) become `uses: $/.github/actions/osv-scan`, GitHub's self-repository syntax.
- Define the Accepted finding: a Workflow lint or Workflow audit finding left in place on purpose, recorded in the repository with its reason.
    - At its line when the tool allows: `# zizmor: ignore[...]` or `# shellcheck disable=...`.
    - Otherwise in `.github/actionlint.yaml`, scoped by path and message.
    - `.github/zizmor.yml` stays at zizmor's defaults: a comment and an empty `rules` map.
    - The only one today: actionlint 1.7.12 rejects a step-level `$/` reference.
- Make the full-SHA pin with a version comment a requirement the Workflow audit enforces.
- README documents both checks under "Working on This Repository".

## Capabilities

### New Capabilities

- `workflow-lint`: where the Workflow lint runs (pre-commit, CI), what it checks, when shellcheck is part of it, and how its Accepted findings are recorded.
- `workflow-audit`: where the Workflow audit runs (pre-commit offline, CI online, daily report), its blocking policy, the workflow hardening it enforces, including the SHA pin of every action, and how its Accepted findings are recorded.

### Modified Capabilities

- `git-hooks`: "lint-staged configuration" gains the staged-workflow entries, which run after oxfmt.

## Impact

- New files: `.github/actionlint.yaml`, `.github/zizmor.yml` and `.github/workflows/workflow-audit.yml`.
- Changed files:
    - `mise.toml`, `mise.lock`, `lint-staged.config.ts`.
    - `.github/workflows/ci.yml`: the `main` job's mise step installs the new tools, two new steps, and `$/` for the CVE gate step.
    - `.github/workflows/cve-scan.yml`: `$/` for the CVE gate step.
    - `.github/actions/osv-scan/action.yml`: its mise step installs only osv-scanner.
    - `README.md`.
- No new action: the new steps and workflow reuse the `actions/checkout`, `jdx/mise-action` and `github/codeql-action/upload-sarif` SHAs the repository already pins.
- The `main` job's permissions do not change. `security-events: write` is added only to the report job, which uploads SARIF.
- chezmoi never applies the new files to `$HOME`: `mise.toml` and `mise.lock` stay in `.chezmoiignore.tmpl`, and the config files sit under `.github/`.
- Developers need nothing new: the hooks already require mise and install pinned tools on first use.
- Terms: Workflow lint, Workflow audit and Accepted finding, added to the Tooling section of `GLOSSARY.md`. Task: `agentic-task-6c2p.108`.
