# workflow-audit Specification

## Purpose
Defines the Workflow audit: the check that fails a change when a CI workflow could be abused, where it runs, which audits run offline and online, the daily report it sends to the Security tab, the hardening the workflows keep to pass it, and how its Accepted findings are recorded.

## Requirements

### Requirement: The audit uses the pinned zizmor with its defaults

The Workflow audit SHALL run zizmor at the version `mise.toml` pins, with zizmor's default persona and default audit settings. `mise.lock` SHALL hold a download URL and checksum for zizmor on `linux-x64`, `macos-arm64` and `macos-x64`. The repository SHALL keep `.github/zizmor.yml` with an empty `rules` map and a comment saying why the file exists, and SHALL NOT change a default there unless a change records why. Each finding SHALL name the audit, file, line and severity.

#### Scenario: Unpinned action

- **WHEN** a workflow uses `actions/checkout@v4` or any other action by tag or branch
- **THEN** the Workflow audit reports an `unpinned-uses` finding with its file and line

#### Scenario: Config file kept with defaults

- **WHEN** a developer opens `.github/zizmor.yml`
- **THEN** it holds a comment saying why it exists and `rules: {}`
- **AND** zizmor reports the same findings as it would with no config file

#### Scenario: Pinned version

- **WHEN** a different zizmor is on the developer's PATH
- **THEN** the Workflow audit still runs the version `mise.toml` pins

#### Scenario: Locked download

- **WHEN** `mise install --locked` runs with empty mise data, cache and state directories
- **THEN** it downloads the pinned zizmor and verifies its checksum against `mise.lock`

### Requirement: Any audit finding blocks

The Workflow audit SHALL fail on every finding the default persona reports that is not an Accepted finding, whatever its severity or confidence, including `low` findings (labelled `help` in zizmor's text output) and `informational` ones. A zizmor version bump that brings a new finding SHALL fix it, or record it as an Accepted finding, in the bump's own pull request.

#### Scenario: Low-severity finding

- **WHEN** the only finding is of `low` severity, such as a `./` same-repository reference
- **THEN** the Workflow audit exits non-zero

#### Scenario: Informational finding

- **WHEN** the only finding is `informational`, such as a low-confidence template injection from a step output
- **THEN** the Workflow audit exits non-zero

#### Scenario: zizmor bump with a new audit

- **WHEN** a pull request bumps zizmor and the new version reports a finding on unchanged workflows
- **THEN** the `main` check of that pull request fails until the same pull request fixes or accepts the finding

### Requirement: Pre-commit audits staged workflows offline

The pre-commit hook SHALL run the Workflow audit, through lint-staged, on each staged file under `.github/workflows/` ending in `.yml` or `.yaml`, in zizmor's offline mode even when a GitHub token is in the environment, and SHALL block the commit on a finding. When no workflow file is staged, the Workflow audit SHALL NOT run.

#### Scenario: Staged workflow with a finding

- **WHEN** a developer stages a workflow whose checkout keeps its git credential and commits
- **THEN** the commit is blocked
- **AND** the hook prints the finding

#### Scenario: Token in the environment

- **WHEN** `GH_TOKEN` is set while the hook runs
- **THEN** the Workflow audit makes no GitHub API request

#### Scenario: No workflow staged

- **WHEN** the staged changes contain no file under `.github/workflows/`
- **THEN** the Workflow audit does not run

### Requirement: CI audits the repository online

The `main` job of `ci.yml` SHALL run the Workflow audit over the repository on every pull request and every push to `main`, with the job's GitHub token so the online audits run as well, and SHALL fail on a finding. It SHALL run even when the Secret scan or the Workflow lint failed. It SHALL report each finding as an annotation of the run, SHALL NOT upload SARIF, and SHALL NOT add a permission to the job.

#### Scenario: Version comment that does not match the pin

- **WHEN** a workflow pins an action by SHA with a `# vX.Y.Z` comment naming a tag that points to another commit
- **THEN** the `main` check fails with a `ref-version-mismatch` finding

#### Scenario: Finding in a pull request

- **WHEN** a pull request introduces a Workflow audit finding
- **THEN** the finding appears as an annotation on the pull request

#### Scenario: Pull request that changes no workflow

- **WHEN** a pull request changes no workflow file
- **THEN** the `main` job still audits every workflow, so a newly reported advisory on a pinned action fails it

### Requirement: A daily run reports findings to the Security tab

A daily run of the Workflow audit reports its findings to the Security tab and fails nothing. The workflow `workflow-audit.yml` SHALL run it online over the repository once a day in the Europe/Madrid time zone and on manual dispatch, upload the findings as SARIF under the category `zizmor`, and fail only when zizmor or the upload fails. The workflow SHALL hold one job, with `contents: read` and `security-events: write` and no other permission.

#### Scenario: Finding on main

- **WHEN** the daily run finds a Workflow audit finding on `main`
- **THEN** the run passes
- **AND** the finding shows as an alert in the Security tab

#### Scenario: Tool failure

- **WHEN** zizmor cannot run, for example because its download does not match `mise.lock`
- **THEN** the run fails and uploads nothing

#### Scenario: Manual run

- **WHEN** a maintainer dispatches `workflow-audit.yml` on `main`
- **THEN** it runs the same audit and upload as the daily run

### Requirement: The Security tab is a view only

An Accepted finding SHALL be recorded only in the repository: at its line, or in `.github/actionlint.yaml` for a Workflow lint finding. Dismissing an alert in the Security tab SHALL NOT accept a finding.

#### Scenario: Alert dismissed in the Security tab

- **WHEN** a maintainer dismisses a Workflow audit alert in the Security tab without recording an Accepted finding in the repository
- **THEN** the Workflow audit in the `main` job still fails on that finding

### Requirement: All GitHub Actions SHALL be pinned to commit SHA

Every `uses:` reference to a GitHub Action in the workflows and composite actions under `.github/` SHALL use a 40-character commit SHA as its ref, followed by a `# vX.Y.Z` comment with the readable version of that commit, for third-party actions and GitHub's own `actions/*` alike. The Workflow audit SHALL enforce it. A same-repository reference uses the `$/` self-repository syntax and carries no SHA.

#### Scenario: Pinned action

- **WHEN** a workflow contains `uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1`
- **THEN** the reference is valid and the readable version is documented in the comment

#### Scenario: Mutable tag on any action is rejected

- **WHEN** a workflow contains `uses: oven-sh/setup-bun@v2` or `uses: actions/checkout@v4` (no SHA)
- **THEN** the Workflow audit fails on it, in the pre-commit hook and in CI

#### Scenario: Version comment that does not match the SHA

- **WHEN** a workflow pins an action by SHA but its `# vX.Y.Z` comment names a tag that points to a different commit
- **THEN** the Workflow audit fails on it in CI, where the online audits run

#### Scenario: Missing version comment

- **WHEN** a workflow pins an action by SHA with no `# vX.Y.Z` comment
- **THEN** the reference is non-compliant, but only review catches it: the Workflow audit's default persona does not report a missing comment

#### Scenario: Composite action

- **WHEN** `.github/actions/osv-scan/action.yml` pins an action by tag
- **THEN** the Workflow audit fails on it in CI, which audits the whole repository, while the pre-commit hook, which reads only workflow files, does not

### Requirement: Checkouts keep no git credential unless the job pushes

Every `actions/checkout` step SHALL set `persist-credentials: false`, except in a job that runs `git push` with that credential. Such a job SHALL set `persist-credentials: true` explicitly.

#### Scenario: Job that only reads

- **WHEN** a job checks out the repository and never pushes, as every job in this repository does today
- **THEN** its checkout sets `persist-credentials: false`

#### Scenario: Job that pushes

- **WHEN** a job is added that checks out the repository to push a commit with the checkout's credential
- **THEN** its checkout sets `persist-credentials: true`

### Requirement: Step outputs reach run scripts through the environment

A `run:` script SHALL NOT expand a step output, a workflow input or an event payload field with `${{ }}`. It SHALL read the value from an `env` entry instead.

#### Scenario: Pull request base commit

- **WHEN** the `main` job's CVE scan scope step uses the pull request's base commit in its script
- **THEN** the script reads it from the `BASE_SHA` environment variable

### Requirement: Same-repository references use the self-repository syntax

A `uses:` reference to an action or reusable workflow in this repository SHALL use the `$/` self-repository syntax, not a `./` workspace-relative path.

#### Scenario: CVE gate step

- **WHEN** the `main` job of `ci.yml` or the scan job of `cve-scan.yml` runs the CVE gate
- **THEN** its step uses `$/.github/actions/osv-scan`

### Requirement: Workflow audit Accepted findings are recorded at their line

A Workflow audit finding SHALL stay in place only as an Accepted finding, recorded on the finding's line as `# zizmor: ignore[<audit>] <reason>`. An audit SHALL NOT be disabled for the whole repository, and a finding SHALL NOT be ignored by a file-and-line entry in a config file.

#### Scenario: Accepted finding

- **WHEN** a line carries `# zizmor: ignore[<audit>] <reason>`
- **THEN** the Workflow audit skips that finding on that line
- **AND** the same problem on any other line still fails it

### Requirement: The Workflow audit is documented

`README.md` SHALL describe the Workflow audit in the section `### Workflow lint and Workflow audit` under "Working on This Repository": the command that runs it by hand, that the hook runs it offline while CI also runs the online audits, that the daily report fills the Security tab, and how to record an Accepted finding.

#### Scenario: Developer reads README

- **WHEN** a developer looks up how to run the Workflow audit locally
- **THEN** README gives a command that runs as written
- **AND** explains that a finding is fixed, or recorded at its line with a reason, and that dismissing an alert in the Security tab accepts nothing
