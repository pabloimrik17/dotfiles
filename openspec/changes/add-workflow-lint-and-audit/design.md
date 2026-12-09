# Design

## Context

- `add-osv-cve-gate` and `add-gitleaks-secret-scan` (archived on 2026-12-08) set up the base:
    - `mise.toml` and `mise.lock` (linux-x64, macos-arm64, macos-x64), with `min_version = "2026.10.0"`; gitleaks 8.30.1 and osv-scanner 2.7.1 today. `.chezmoiignore.tmpl` lists both files.
    - `.husky/pre-commit`: the mise check, the `MISE_EXEC_AUTO_INSTALL`/`MISE_AUTO_INSTALL` exports, `bunx lint-staged --config lint-staged.config.ts`, then gitleaks.
    - The required `main` job of `ci.yml` (every pull request and every push to `main`): checkout with full history, "Require mise.lock", `jdx/mise-action@d5574b52816a478f9d4e6529a3f6ff17a8a36785 # v5.2.8` with `version: 2026.11.8`, `cache: false` and `install_args: gitleaks`, the Secret scan, the CVE gate, then Bun, formatting, OpenSpec and fallow steps. It holds `contents: read` and `security-events: write`, the latter for the CVE gate's SARIF.
- `lint-staged.config.ts` is a plain object with three keys: `"*"` runs oxfmt, `"renovate.json"` the Renovate validator, `"*.{ts,js,json,jsonc}"` the fallow audit. lint-staged 17.1.0 starts different keys at the same time; the commands of one key run in order, including the commands a function in that key returns (lint-staged README, `--concurrent`: "subtasks … will always be run sequentially").
- Five workflows and one composite action:
    - `ci.yml`; `cve-scan.yml` (push to `main`, daily, dispatch); `fallow.yml` (pull requests); `renovate-config-validator.yml` (pull requests touching the Renovate config).
    - `pullfrog.yml`: generated, "do not edit except where indicated", with one marked local addition (its own mise step).
    - `.github/actions/osv-scan/action.yml`: the CVE gate, called by `ci.yml:88` and `cve-scan.yml:30` as `uses: ./.github/actions/osv-scan`. Its mise step has no `install_args`, so it installs every tool `mise.toml` pins; this change gives it `install_args: osv-scanner`.
- Every checkout already sets `persist-credentials: false`, and no job pushes. Every `uses:` is SHA-pinned with a `# vX.Y.Z` comment.
- Baseline, measured on 2026-12-09 on this Mac (arm64):
    - **actionlint 1.7.12, without shellcheck:** 0 findings.
    - **actionlint 1.7.12, with shellcheck 0.11.0:** 0 findings; it finished, with no hang.
    - **zizmor 1.32.0, default persona:** 2 findings, the same offline and online: `self-repository` (low, shown as `help`) at `ci.yml:88` and `cve-scan.yml:30`. 30 more are suppressed by the persona. `zizmor .` collects the five workflows and the composite action and skips gitignored paths such as `node_modules`.
- chezmoi does not read source entries whose name starts with `.`, so nothing under `.github/` is ever applied to `$HOME` (checked on 2026-12-09 with `chezmoi managed` on a scratch source directory).
- The state of actionlint upstream: no release since 1.7.12 (2026-03-30). Support for `$/` and the fix for the darwin shellcheck deadlock (rhysd/actionlint#650) are both unreleased.

## Goals / Non-Goals

**Goals:**

- Hooks and CI run the same pinned tools with the same repository config.
- The current workflows pass with no Workflow audit Accepted finding and one Workflow lint Accepted finding.
- The repository's Security tab shows the Workflow audit's view of `main` once a day, without making it a second place to accept findings.

**Non-Goals:**

- The pedantic and auditor personas.
- Pullfrog's own mise step: it installs gitleaks for the agent's hooks and stays as it is.
- Renovate rules for the new tools.
- Moving `fallow.yml`'s top-level write permissions into its job (see "Hardening carried over").

## Decisions

### Tools and backends

```toml
[tools]
gitleaks = "8.30.1"
osv-scanner = "2.7.1"
zizmor = "1.32.0"
"aqua:rhysd/actionlint" = "1.7.12"
shellcheck = "0.11.0"
```

- `zizmor` and `shellcheck` resolve through the mise registry to `aqua:zizmorcore/zizmor` and `aqua:koalaman/shellcheck`: release binaries with checksums.
- actionlint keeps an explicit `aqua:rhysd/actionlint`. Its registry short name has pointed at a fork before, and an explicit backend does not depend on the registry.
- `mise lock` adds the three tools for the existing `lockfile_platforms`.
- Alternative: `zizmorcore/zizmor-action`. Rejected: CI installs every pinned binary through `jdx/mise-action`, as gitleaks and osv-scanner already are.

### Hook entries in lint-staged

The `"*"` key becomes an array of two steps, so the workflow checks run only after oxfmt has written the staged files. The other two keys stay as they are.

```ts
import { existsSync } from "node:fs";
import path from "node:path";
import type { Configuration } from "lint-staged";

const WORKFLOW_FILES = /^\.github\/workflows\/[^/]+\.ya?ml$/;

// toRelativePath, quoted and forStaged as in the helpers below
// …

export default {
    // A key's commands run in order, so the workflow checks read what oxfmt wrote.
    "*": [
        "oxfmt --no-error-on-unmatched-pattern --ignore-path .oxfmtignore",
        (filenames: readonly string[]): string[] => [
            ...forStaged(WORKFLOW_FILES, "mise x -- zizmor --offline", filenames),
            // No shellcheck: actionlint 1.7.12 can deadlock on it (rhysd/actionlint#650); CI runs it.
            ...forStaged(WORKFLOW_FILES, "mise x -- actionlint -shellcheck= -pyflakes=", filenames),
        ],
    ],
    "renovate.json": "bunx --package renovate@44.239.1 renovate-config-validator --strict",
    "*.{ts,js,json,jsonc}": () => "bunx fallow audit",
} satisfies Configuration;
```

- `forStaged(pattern, command, filenames)` tests each path relative to the repository root against the pattern and returns `command` with the matching files appended as quoted absolute paths, or no command when none match. `quoted` wraps a path in the quote character it lacks, because lint-staged splits commands without escapes.
- The function runs when lint-staged builds its task list, before oxfmt. It only builds the command strings; the commands themselves run after oxfmt, because they are later commands of the same key.
- `satisfies Configuration` stays: lint-staged 17.1.0's `Configuration` accepts an array that mixes strings and functions returning `string[]`.
- lint-staged inherits the `MISE_*` exports from `.husky/pre-commit`, so `mise x` runs the pinned binary. The hook runs at the repository root, where actionlint finds `.github/actionlint.yaml` and its path globs match the absolute paths lint-staged passes.
- `-shellcheck=`: actionlint 1.7.12 can deadlock when it calls shellcheck on darwin arm64 (rhysd/actionlint#650). The 2026-12-09 baseline run on this arm64 Mac did not hang, but a hung hook leaves the unstaged work in lint-staged's backup stash. Re-enable it once a fixed actionlint ships.
- `-pyflakes=`: no workflow runs Python, and an empty flag stops actionlint from using whatever pyflakes is on PATH.
- zizmor `--offline`: no network in the hook, even when `GH_TOKEN` is set.
- Alternative: a fourth key `".github/workflows/*.{yml,yaml}"`. Rejected: lint-staged starts it at the same time as `"*"`, so the checks would read files oxfmt is still writing.
- Alternative: `defineConfig` with one `"**/*"` array for every entry. Rejected: it would rewrite the Renovate and fallow entries, which `git-hooks` and `fallow-project-config` describe as they are.

### CI steps in the `main` job

The mise step installs the new tools, and two steps follow right after the Secret scan:

```yaml
            # No cache, so every run downloads each pinned tool and checks it against mise.lock.
            - name: Install mise and the pinned tools
              uses: jdx/mise-action@d5574b52816a478f9d4e6529a3f6ff17a8a36785 # v5.2.8
              with:
                  version: 2026.11.8
                  cache: false
                  install_args: gitleaks zizmor aqua:rhysd/actionlint shellcheck

            # … 🔍 Secret scan …

            - name: 🔍 Lint workflows
              if: ${{ !cancelled() }}
              run: actionlint -pyflakes= -format '{{range .}}::error file={{.Filepath}},line={{.Line}},col={{.Column}},title=actionlint [{{.Kind}}]::{{.Message}}\n{{end}}'

            - name: 🔍 Audit workflows
              if: ${{ !cancelled() }}
              env:
                  GH_TOKEN: ${{ github.token }}
              run: zizmor --format github .
```

The mise step is renamed "Install mise and the pinned tools", and its comment and the "Require mise.lock" message say "the pinned tools" instead of gitleaks.

- **Required check:** the steps sit in `main`, the check the "Protected branches" ruleset requires, as the Secret scan and the CVE gate do. A new job would need its own result in `main` or a ruleset change.
- **Placement:** right after the Secret scan, so a workflow finding never skips it, and before the CVE scan scope, whose depth-1 fetch only touches history. Both run before Bun installs `node_modules`; `zizmor .` skips gitignored paths anyway.
- **Shellcheck:** the lint step finds shellcheck on the PATH that mise-action set up. On Linux, actionlint's shellcheck pipe only blocks above 64 KB per script, far beyond these workflows.
- **Annotations:** the `-format` template prints each actionlint finding as an `::error` line, which GitHub shows as an annotation; zizmor's `--format github` does the same and keeps zizmor's exit code.
- **Both steps carry `if: ${{ !cancelled() }}`:** a failed Secret scan still lets both workflow checks report, and the audit runs even when the lint step failed, so one push reports everything. Later steps keep their own behaviour.
- **Online audits:** `GH_TOKEN` turns on `impostor-commit`, `known-vulnerable-actions`, `ref-confusion` and `ref-version-mismatch`.
- **No path filter:** an online audit can fail without any workflow change, when an advisory lands on a pinned action. The steps take seconds.
- **No SARIF and no new permission:** the gate blocks, so `main` stays at zero findings, and annotations show them on the pull request. `security-events: write` stays on `main` for the CVE gate only.
- Alternative: steps right after the mise step. Rejected: a workflow finding would skip the Secret scan, which then reports nothing until the workflow is fixed.

### Daily report to the Security tab

The repository is public, so code scanning is free. A new workflow `workflow-audit.yml` keeps the Security tab current with the Workflow audit's view of `main`:

```yaml
name: Workflow audit report

# The Workflow audit gate runs in ci.yml's main job and uploads nothing. This
# workflow only fills the Security tab: its findings never fail it.
on:
    schedule:
        - cron: "23 6 * * *"
          timezone: Europe/Madrid
    workflow_dispatch: {}

permissions:
    contents: read

jobs:
    report:
        runs-on: ubuntu-latest
        permissions:
            contents: read
            security-events: write
        steps:
            - name: Checkout code
              uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
              with:
                  persist-credentials: false

            # The mise action adds --locked only when mise.lock exists, so a missing lock must fail here.
            - name: Require mise.lock
              run: |
                  test -f mise.lock || { echo "::error::mise.lock is missing, so zizmor cannot be installed locked."; exit 1; }

            # No cache, so every run downloads zizmor and checks it against mise.lock.
            - name: Install mise and zizmor
              uses: jdx/mise-action@d5574b52816a478f9d4e6529a3f6ff17a8a36785 # v5.2.8
              with:
                  version: 2026.11.8
                  cache: false
                  install_args: zizmor

            # --no-exit-codes: findings exit 0; a tool failure still fails the run.
            - name: 🔍 Audit workflows
              env:
                  GH_TOKEN: ${{ github.token }}
              run: zizmor --format sarif --no-exit-codes . > "$RUNNER_TEMP/zizmor.sarif"

            - name: Upload SARIF
              uses: github/codeql-action/upload-sarif@33d7b85da1a04171e211befe2c739303b9a4c066 # v4.39.3
              with:
                  sarif_file: ${{ runner.temp }}/zizmor.sarif
                  category: zizmor
```

- **Schedule:** the form of `cve-scan.yml` at another minute (06:23 instead of 06:53, Europe/Madrid).
- **Fails nothing on findings:** zizmor 1.32.0's `--no-exit-codes` disables every exit code "besides success and tool failure". A failed install, a failed audit run or a failed upload still fails the run. Checked on 2026-12-09: the command writes SARIF 2.1.0 with the 2 baseline findings and exits 0.
- **Category `zizmor`:** keeps these alerts apart from the CVE gate's `osv-scanner` category.
- **"Require mise.lock":** the same guard as `main` and the CVE gate action. Without `mise.lock`, mise-action would install zizmor unlocked.
- **The Security tab is a view only.** An Accepted finding lives in the repository, at its line or in `.github/actionlint.yaml`. Dismissing an alert there accepts nothing, and the gate in `main` still fails on the finding.
- **Not on pushes or pull requests:** the gate in `main` already blocks every finding, so a report per push would only repeat it. The daily run catches what changes without a commit: a new advisory on a pinned action, or a moved tag.
- **Proof:** a workflow that only runs on a schedule or dispatch cannot run from the pull request that adds it. The tasks run its zizmor command by hand before the merge and dispatch it once after.
- Alternative: no report, as the pilot decided. Rejected by the owner for this public repository: the Security tab gives a dated, browsable view of `main` that annotations on old runs do not.
- Alternative: upload SARIF from the gate. Rejected: it would tie the pull request check to code scanning and repeat the alerts on every run.

### The CVE gate action installs only osv-scanner

The action's mise step has no `install_args`, so after this change it would also download zizmor, actionlint and shellcheck on every CVE scan. It gains `install_args: osv-scanner`, the one tool it runs. Its SHA, `version`, `cache: false` and the "Require mise.lock" guard stay. No spec says the action installs every tool, so no spec changes.

### Fixing the baseline

| Finding | Fix |
| --- | --- |
| `self-repository` × 2 | `uses: $/.github/actions/osv-scan` in `ci.yml` (step "🔍 CVE gate") and `cve-scan.yml`, plus the `.github/actionlint.yaml` entry below |

`$/` (GitHub, 2026-07-30) resolves from the workflow's own commit with no checkout. GitHub's pinning policies treat it as pinned, and they do not treat `./` as pinned. No spec names the `./` path, so no spec sentence becomes false. The `main` job's "CVE scan scope" filter lists `.github/actions/osv-scan/` by path, which `$/` does not change.

`.github/actionlint.yaml`:

```yaml
# actionlint reads this file. Each entry is an Accepted finding: a Workflow lint
# finding left in place on purpose, with a comment giving the reason it stays.
paths:
    .github/workflows/**/*.{yml,yaml}:
        ignore:
            # Accepted finding: actionlint 1.7.12 predates GitHub's self-repository syntax (uses: $/...). Remove once actionlint accepts it.
            - 'specifying action "\$/[^"]+" in invalid format'
```

actionlint 1.7.12 rejects a step-level `$/` with "specifying action "$/…" in invalid format because ref is missing", which this pattern matches. Checked on 2026-12-09 on a scratch copy with both `$/` edits: the entry silences both findings, for the whole repository and for the two files passed as absolute paths from the repository root, and a planted invalid `shell:` still fails; zizmor reports no finding. A job-level reusable workflow call gives a different message, which this repository does not need.

- Alternative: keep `./` with an inline `# zizmor: ignore[self-repository]`. Rejected: `$/` is the current form and needs no checkout.
- Alternative: disable the `self-repository` audit for the whole repository. Rejected: it would hide future `./` uses.

### Accepted findings and config files

There is one mechanism per tool, so each Accepted finding has one obvious place:

| Finding from | Recorded as |
| --- | --- |
| zizmor | `# zizmor: ignore[<audit>] <reason>` on the line |
| shellcheck | `# shellcheck disable=SC<code> # <reason>` in the script |
| any other actionlint check | `.github/actionlint.yaml`, scoped by path and message, because actionlint has no inline form |

`.github/zizmor.yml`:

```yaml
# zizmor reads this file. It is kept with zizmor's defaults on purpose, so there
# is one place to change one. An Accepted finding is never recorded here, but on
# its line with `# zizmor: ignore[<audit>] <reason>`.
rules: {}
```

zizmor 1.32.0 rejects an empty file (missing field `rules`), so the empty `rules` map is the smallest valid content. A default changes there only in a change that records why. zizmor's default `unpinned-uses` policy already requires a hash pin for every action, `actions/*` included.

Both files always exist, so the config of each tool has one known place even before it holds anything.

### Blocking from the first commit, default persona

Every finding blocks, whatever its severity: high, medium, low (labelled `help` in the text output) or informational. A run whose only finding is low exits 12, as the baseline run did.

- Alternative: block only from a severity threshold. Rejected: low and informational findings take a line or two to fix, and zizmor rates some findings differently offline and online, so a threshold would let the hook and CI disagree.
- A zizmor bump that adds an audit fails its own pull request, never `main`, because `mise.lock` pins zizmor. The fix, or an Accepted finding, goes into that pull request.

### Hardening carried over

Each hardening requirement holds today and is one the Workflow audit enforces:

- Checkouts keep no git credential (`artipacked`): every checkout sets `persist-credentials: false`, and no job pushes.
- Step outputs, inputs and event fields reach scripts through `env` (`template-injection`): the CVE scan scope step reads `BASE_SHA`.
- Same-repository references use `$/` (`self-repository`).
- Every action is pinned to a full commit SHA with a version comment (`unpinned-uses`, and `ref-version-mismatch` online). This is new as a requirement; until now only review kept it. zizmor's default persona does not report a missing comment, so review still catches that one.

Not carried over: "Permissions are granted per job". `fallow.yml` grants `checks: write` and `pull-requests: write` at the top level, as the `fallow-ci` spec describes, and zizmor reports nothing for that single-job workflow. Moving them is a separate change.

## Risks / Trade-offs

- [actionlint is unmaintained, so the `$/` entry and the hook's `-shellcheck=` may stay for a long time] → Both are recorded with the condition that removes them.
- [actionlint checks an action's inputs only for references in its built-in data, which names tags, so it checks none of the SHA-pinned actions here] → Accepted: SHA pins stay. A misspelled input only draws a runner warning. The Workflow audit still catches a misspelled `persist-credentials`.
- [The composite action is audited only in CI and the daily report: the hook matches workflows only, and actionlint never reads composite actions] → Acceptable: CI is the authority, and the composite action rarely changes.
- [A new advisory on a pinned action fails the `main` check of an unrelated pull request] → Intended: bump the action, in that pull request or a separate one.
- [Regenerating `pullfrog.yml` drops `persist-credentials: false`] → The Workflow audit fails and prompts re-adding it.
- [GitHub disables a scheduled workflow after 60 days without repository activity] → The daily report stops showing new alerts; the gate in `main` is unaffected. A dispatch re-enables it.

## Migration Plan

One pull request against `main`, this one, with no data migration. Rollback is a revert of that pull request. After the merge, dispatch `workflow-audit.yml` once and check its upload in the Security tab.
