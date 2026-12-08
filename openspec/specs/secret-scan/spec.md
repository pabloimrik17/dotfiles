# secret-scan Specification

## Purpose
Defines the Secret scan: the check that fails a change when the change, or the history it builds on, adds text matching a credential pattern, which gitleaks and configuration it uses, what its CI run covers, and how False positives and Revoked secrets are recorded so the scan skips them. The `git-hooks` capability defines its runs in the pre-commit and pre-push hooks.

## Requirements

### Requirement: The scan uses the pinned gitleaks with the repository config

The Secret scan SHALL run gitleaks at the version `mise.toml` pins, with gitleaks' default rules extended by `.gitleaks.toml` and with the fingerprints in `.gitleaksignore`. `mise.lock` SHALL hold a download URL and checksum for gitleaks on `linux-x64`, `macos-arm64` and `macos-x64`. The scan's output SHALL redact the matched text and name the rule, file, line and commit of each finding.

#### Scenario: Finding output

- **WHEN** the Secret scan finds a match
- **THEN** it prints the rule, file, line and commit of the match
- **AND** the matched text is redacted

#### Scenario: Default rules

- **WHEN** a commit adds a token in a format one of gitleaks' default rules describes
- **THEN** the Secret scan finds it without a rule in `.gitleaks.toml`

#### Scenario: Locked download

- **WHEN** `mise install --locked` runs with empty mise data, cache and state directories
- **THEN** it downloads the pinned gitleaks and verifies its checksum against `mise.lock`

### Requirement: Inline allow comments are ignored

Every Secret scan command SHALL pass `--ignore-gitleaks-allow`: the pre-commit hook, the pre-push hook, the CI scan and the by-hand command the documentation gives. An exception SHALL exist only as a False positive in `.gitleaks.toml` or as a Revoked secret in `.gitleaksignore`.

#### Scenario: Allow comment on a matching line

- **WHEN** a commit adds a line that matches a rule and carries a `gitleaks:allow` comment
- **THEN** the Secret scan still reports the match

#### Scenario: Every command carries the flag

- **WHEN** `.husky/pre-commit`, `.husky/pre-push`, the Secret scan step of `ci.yml` and the by-hand command in `README.md` are inspected
- **THEN** each gitleaks command includes `--ignore-gitleaks-allow`

### Requirement: The exception files always exist

`.gitleaks.toml` and `.gitleaksignore` SHALL exist at the repository root even when they record no exception, each under a header comment that says what belongs in it. `.gitleaks.toml` SHALL always hold `[extend]` with `useDefault = true`.

#### Scenario: No exception recorded

- **WHEN** no False positive and no Revoked secret is recorded
- **THEN** `.gitleaks.toml` holds its header comment and `[extend]` with `useDefault = true`
- **AND** `.gitleaksignore` holds only its header comment

#### Scenario: Configuration without the default rules

- **WHEN** `.gitleaks.toml` is empty or holds only comments
- **THEN** gitleaks loads no rules and the Secret scan reports no leaks, even on a planted token
- **AND** for that reason `[extend]` with `useDefault = true` is never removed from the file

### Requirement: CI scans the full history on every run

The `main` job of `ci.yml` SHALL run the Secret scan over the full history of the commit it checks out, on every pull request and on every push to `main`, and SHALL fail when it finds a match. Its checkout SHALL fetch the full history.

#### Scenario: Pull request adds a secret

- **WHEN** a pull request contains a commit that adds a credential
- **THEN** the `main` check fails
- **AND** the pull request cannot be merged

#### Scenario: New rule matches an old commit

- **WHEN** a pull request only bumps gitleaks and the new version has a rule that matches a commit already on `main`
- **THEN** the `main` check of that pull request fails

#### Scenario: Unrelated change

- **WHEN** a pull request changes only dotfiles or Markdown
- **THEN** the `main` job still runs the Secret scan over the full history

#### Scenario: Commits older than the pull request's base

- **WHEN** a pull request triggers CI
- **THEN** the Secret scan reads every commit reachable from the checked-out commit, including the commits older than the pull request's base

#### Scenario: Clean history

- **WHEN** no commit in the history adds a match beyond the recorded False positives and Revoked secrets
- **THEN** the Secret scan step passes

### Requirement: A False positive is recorded as a rule-scoped pattern

A False positive SHALL be recorded in `.gitleaks.toml` as one `[[allowlists]]` entry: `targetRules` naming the one rule that matched, a regex on the captured value (or on the whole match, with `regexTarget = "match"`), and a `description` stating why it is not a credential. A False positive SHALL NOT be recorded as a fingerprint, as an inline comment, or keyed on a line or a commit.

#### Scenario: Recorded False positive moves

- **WHEN** text containing a recorded False positive moves to another line or file
- **THEN** the Secret scan still skips it

#### Scenario: Real token for the same rule

- **WHEN** a commit adds a real-looking token that the same rule matches and the recorded regex does not
- **THEN** the Secret scan still finds it

### Requirement: A path in a False positive entry narrows the regex

An entry MAY name a path to narrow its regex, and SHALL NOT name a path in place of the regex. An entry that names a path SHALL set `condition = "AND"`, because without it gitleaks skips every match of the rule in that path.

#### Scenario: Path narrows the regex

- **WHEN** an entry names a path and a regex with `condition = "AND"`, and the file at that path holds a second match of the same rule that the regex does not match
- **THEN** the Secret scan still reports the second match

### Requirement: A real credential is revoked and recorded as a Revoked secret

A real credential found in history SHALL be revoked and rotated at its provider. Its commit fingerprint SHALL be added to `.gitleaksignore` under a comment line giving the revocation date, the provider and the reason. A fingerprint without the commit SHALL NOT be added. History SHALL NOT be rewritten. The credential SHALL NOT be recorded as a False positive.

#### Scenario: Leaked credential

- **WHEN** the Secret scan finds a real credential in a commit already pushed
- **THEN** the credential is revoked and rotated
- **AND** its fingerprint (commit, file, rule and line) is added to `.gitleaksignore` under a line `# revoked YYYY-MM-DD: <provider, reason>`
- **AND** it is not recorded as a False positive

#### Scenario: Same credential added again

- **WHEN** a new commit adds a credential that is already recorded as a Revoked secret
- **THEN** the Secret scan finds it, because the fingerprint names a different commit

#### Scenario: Fingerprint without a commit

- **WHEN** a line of `.gitleaksignore` holds a fingerprint without its commit
- **THEN** it would skip that file, rule and line in every commit, so the line is not accepted in review

### Requirement: A Revoked secret needs a squash merge

The pull request that records a Revoked secret SHALL also remove the credential from the files, and SHALL be merged as a squash merge, never as a rebase merge.

#### Scenario: Squash merge

- **WHEN** a pull request whose branch holds the commit that added the credential records it, removes it from the files and is merged as a squash merge
- **THEN** `main` gets one commit that does not add the credential, and the Secret scan of `main` passes

#### Scenario: Rebase merge

- **WHEN** that pull request is merged as a rebase merge instead
- **THEN** `main` gets the commit that added the credential under a new id the fingerprint does not name, and the Secret scan of `main` fails

### Requirement: The Secret scan is documented

`README.md` SHALL describe the Secret scan under "Working on This Repository": the command to run it by hand, how to record a False positive and a Revoked secret, that a real credential is revoked and rotated and history is never rewritten, that an inline allow comment has no effect, and that mise is needed for every commit and every push.

#### Scenario: Developer meets a finding

- **WHEN** a hook blocks a commit or push with a Secret scan finding
- **THEN** README tells the developer how to tell a False positive from a real credential and how to record each
