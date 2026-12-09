# Tasks

One pull request (agentic-task-6c2p.108), the one that carries this proposal. This is the chezmoi source repository: never run `chezmoi apply` while working on it.

## 1. Pin the tools

- [x] 1.1 Add `zizmor = "1.32.0"`, `"aqua:rhysd/actionlint" = "1.7.12"` and `shellcheck = "0.11.0"` to `mise.toml` `[tools]`, then run `mise lock`. Verify:
    - `mise.lock` holds a URL and checksum for `aqua:zizmorcore/zizmor`, `aqua:rhysd/actionlint` and `aqua:koalaman/shellcheck` on linux-x64, macos-arm64 and macos-x64, and the gitleaks and osv-scanner entries are unchanged.
    - `mise install --locked` with empty `MISE_DATA_DIR`, `MISE_CACHE_DIR` and `MISE_STATE_DIR` downloads the three tools and verifies their checksums.
    - `mise x -- zizmor --version`, `mise x -- actionlint -version` and `mise x -- shellcheck --version` print 1.32.0, 1.7.12 and 0.11.0. Run them with no `-C`, which would change the working directory.
- [x] 1.2 Check that chezmoi still applies none of the files this change adds or touches. On a scratch copy of the source directory, `chezmoi -S <copy> -D <empty dir> managed` lists none of `mise.toml`, `mise.lock`, `.github/zizmor.yml` and `.github/actionlint.yaml`; `.chezmoiignore.tmpl` still lists `mise.toml` and `mise.lock`.

## 2. Fix the baseline and add the config files

- [x] 2.1 Change both `uses: ./.github/actions/osv-scan` to `uses: $/.github/actions/osv-scan` (`ci.yml` step "🔍 CVE gate", `cve-scan.yml`), and in the same commit add `.github/actionlint.yaml` with the header and the step-level `$/` entry from design.md, 4-space YAML indent. The hook lints both staged workflows, so the entry must land with them. Verify from the repository root:
    - `mise x -- actionlint -shellcheck= -pyflakes=` passes, and a scratch copy of `ci.yml` with an invalid `shell:` still fails it.
    - `mise x -- zizmor --offline .` reports no `self-repository` finding.
- [x] 2.2 Add `.github/zizmor.yml` with the three-line comment and `rules: {}` from design.md. Verify:
    - `mise x -- zizmor --offline .` and `GH_TOKEN=$(gh auth token) mise x -- zizmor .` report no findings.
    - zizmor discovers the file both for `.` and for one workflow file given as an absolute path, as the hook passes it (`zizmor -v` shows the config it loaded).
- [x] 2.3 Verify the whole baseline is clear from the repository root:
    - `mise x -- actionlint -shellcheck= -pyflakes=` reports nothing. If you run it with shellcheck on this Mac, kill it after a minute: actionlint 1.7.12 can hang on arm64.
    - `GH_TOKEN=$(gh auth token) mise x -- zizmor .` reports no findings and no `# zizmor: ignore` comment exists.
    - `bun run lint:oxfmt` passes.

- [x] 2.4 Give the mise step of `.github/actions/osv-scan/action.yml` `install_args: osv-scanner`, keeping its SHA, `version`, `cache: false` and comment. Verify `mise x -- actionlint -shellcheck= -pyflakes=` and `mise x -- zizmor --offline .` still pass, and on the pull request the "🔍 CVE gate" step's log shows mise installing osv-scanner only.

## 3. Hooks

- [x] 3.1 Restructure `lint-staged.config.ts` as in design.md: the `"*"` key becomes an array whose first step is the current oxfmt command and whose second step is a function returning the `mise x -- zizmor --offline` and `mise x -- actionlint -shellcheck= -pyflakes=` commands for staged files matching `WORKFLOW_FILES`, with the comment on rhysd/actionlint#650. Add the `toRelativePath`, `quoted` and `forStaged` helpers. Keep the `"renovate.json"` and `"*.{ts,js,json,jsonc}"` keys and `satisfies Configuration` unchanged. Verify on a throwaway branch:
    - Staging a workflow edit with an invalid `runs-on` expression blocks the commit with the actionlint finding.
    - Staging `uses: actions/checkout@v4` blocks it with an `unpinned-uses` finding.
    - Staging only an unquoted variable in a `run:` script lets the commit through.
    - Staging a workflow with a formatting change and a finding shows oxfmt finishing before zizmor and actionlint start (`bunx lint-staged --debug` or the task order in the output).
    - A commit with no workflow file runs neither tool.
    - With `GH_TOKEN` set, zizmor makes no network calls.

    Delete the throwaway branch and its commits afterwards.

## 4. CI

- [x] 4.1 Change the `main` job of `ci.yml` as in design.md:
    - `install_args` becomes `gitleaks zizmor aqua:rhysd/actionlint shellcheck`, and the step is renamed "Install mise and the pinned tools". Its comment and the "Require mise.lock" message say "the pinned tools". The SHA, `version: 2026.11.8` and `cache: false` stay.
    - Right after "🔍 Secret scan": "🔍 Lint workflows" (`actionlint -pyflakes=` with the `-format` annotation template), then "🔍 Audit workflows" (`zizmor --format github .`, `GH_TOKEN: ${{ github.token }}`). Both carry `if: ${{ !cancelled() }}`.
    - The job's permissions do not change.

    Verify `mise x -- actionlint -shellcheck= -pyflakes=`, `mise x -- zizmor --offline .` and `bun run lint:oxfmt` pass.
- [x] 4.2 Add `.github/workflows/workflow-audit.yml` ("Workflow audit report") as in design.md: daily at `23 6 * * *` Europe/Madrid plus `workflow_dispatch`, top-level `contents: read`, one job with `contents: read` and `security-events: write`, checkout with `persist-credentials: false`, "Require mise.lock", the `jdx/mise-action` pin with `install_args: zizmor`, `zizmor --format sarif --no-exit-codes .` with `GH_TOKEN`, and the upload with `github/codeql-action/upload-sarif@33d7b85da1a04171e211befe2c739303b9a4c066 # v4.39.3`, category `zizmor`. It cannot run from this pull request, so prove it by hand before the merge:
    - `GH_TOKEN=$(gh auth token) mise x -- zizmor --format sarif --no-exit-codes . > <scratch>/zizmor.sarif` exits 0 and writes SARIF 2.1.0 (`jq '.version, (.runs[0].results | length)'`).
    - The same command on a scratch copy of the repository with a planted finding still exits 0 and the SARIF holds that finding.
    - `mise x -- zizmor --format sarif --no-exit-codes /nonexistent` exits non-zero: a tool failure still fails the step.
    - `mise x -- actionlint -shellcheck= -pyflakes=` and `mise x -- zizmor --offline .` pass on the new file.

## 5. Documentation

- [x] 5.1 In README "Working on This Repository", add `### Workflow lint and Workflow audit` after `### CVE gate`, and update the paragraph that says `mise.toml` pins gitleaks and osv-scanner. Cover:
    - Where each check runs: the pre-commit hook on staged workflow files (actionlint without shellcheck, zizmor offline), the `main` check (shellcheck and the online audits), and the daily report to the Security tab.
    - The manual commands, run from the repository root: `mise x -- actionlint -shellcheck= -pyflakes=` (and that CI adds shellcheck), and `GH_TOKEN=$(gh auth token) mise x -- zizmor .` or `mise x -- zizmor --offline .`.
    - That every finding blocks, at every severity, and is fixed unless it is recorded as an Accepted finding.
    - How to record an Accepted finding with each tool, as in design.md, and that dismissing an alert in the Security tab accepts nothing.

    Verify every documented command runs as written and `bun run lint:oxfmt` passes.

## 6. Integration

- [x] 6.1 Run `openspec validate --changes --no-interactive` and `openspec validate add-workflow-lint-and-audit --strict`, and verify both pass.
- [x] 6.2 On the pull request, verify:
    - The `main` check runs "🔍 Lint workflows" and "🔍 Audit workflows" green, and its "🔍 CVE gate" step runs through `$/` and stays green.
    - A temporary commit with a Workflow audit finding shows it as an annotation and fails `main`; revert it before the review.
    - No workflow run uploads SARIF from the pull request apart from the CVE gate's existing upload.
- [x] 6.3 Right after the merge, dispatch `workflow-audit.yml` on `main` (`gh workflow run workflow-audit.yml --ref main`). Verify the run passes and the Security tab lists a `zizmor` analysis with no open alert.
    - Done on 2026-12-09: run 48280787808 (dispatch on `main`, d8e5994) passed, uploaded SARIF under category `zizmor` with 0 results, and the Security tab has 0 open `zizmor` alerts. CI and the CVE scan on `main` passed on d8e5994 through `$/`.

## Workflow follow-up

- When actionlint, or its replacement, accepts `$/` and ships the darwin shellcheck fix: remove the `.github/actionlint.yaml` entry and drop `-shellcheck=` from the hook.
