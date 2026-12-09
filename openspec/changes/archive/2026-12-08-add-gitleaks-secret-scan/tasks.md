# Tasks

One pull request (agentic-task-6c2p.107). Its first two commits are the archive of `add-osv-cve-gate` and this proposal.

**The planted token.** Several checks below need one. Use a fake AWS access key id of the documented shape: the four-letter prefix of a long-term access key followed by 16 random characters from `A` to `Z` and `2` to `7`, not the example key of the AWS documentation. Generate it at test time. Never write it into this repository, a commit message or the pull request: every check that needs it runs in a scratch clone outside this repository, with the files under test copied in.

## 1. Pin gitleaks and create the exception files

- [x] 1.1 Add `gitleaks = "8.30.1"` to `[tools]` in `mise.toml` and run `mise lock` (design D1). Verify that `mise.lock` holds an `aqua:gitleaks/gitleaks` entry with a URL and a checksum for `linux-x64`, `macos-arm64` and `macos-x64`, that its osv-scanner entries are unchanged, and that `mise install --locked` followed by `mise x -- gitleaks version`, with empty `MISE_DATA_DIR`, `MISE_CACHE_DIR` and `MISE_STATE_DIR`, prints 8.30.1.
- [x] 1.2 Create `.gitleaks.toml` at the root with exactly this content (design D2):

    ```toml
    # Secret scan configuration. Keep [extend] useDefault = true: without it gitleaks loads no rules and reports nothing.
    # A False positive goes below as one [[allowlists]] entry: targetRules with the one rule, a regex on the captured value,
    # and a description that says why. A real credential never goes here: revoke it and record it in .gitleaksignore.
    # The regex is tested against the value the rule captured; regexTarget = "match" tests it against the whole match.
    # An entry that also names paths sets condition = "AND": without it the path alone skips every match of the rule.
    [extend]
    useDefault = true
    ```

    Verify in a scratch clone that a commit adding the planted token is reported with this file, and is not reported when the file is cut down to its comment lines.

- [x] 1.3 Create `.gitleaksignore` at the root with exactly this content (design D2):

    ```text
    # Revoked secrets only. One commit fingerprint per line, <commit>:<file>:<rule>:<line>, under a line
    # "# revoked YYYY-MM-DD: <provider, reason>". Never a fingerprint without the commit: it skips that line in every commit.
    # A False positive never goes here: it is a rule-scoped regex in .gitleaks.toml.
    ```

    Verify in the same scratch clone that the scan result is the same with and without this file.

- [x] 1.4 Verify the baseline and the chezmoi side: `mise x -- gitleaks git --redact -v --no-banner --ignore-gitleaks-allow --log-opts="--remerge-diff HEAD"` reports no leaks over the full history, `chezmoi -S "$PWD" managed` lists neither `.gitleaks.toml` nor `.gitleaksignore`, and `bun run lint:oxfmt` passes.

## 2. Hooks and their documentation

- [x] 2.1 Rewrite `.husky/pre-commit` as in design D3: the mise check with its one-line hint, the two `MISE_*` exports, lint-staged, then the gitleaks line. **The owner applies the edit with a command the lead hands over; a helper verifies and commits.** Verify in a scratch clone, running the hook file under `sh -e`: a staged file with the planted token blocks the commit and prints the redacted rule, file and line; the same line with a `gitleaks:allow` comment is still blocked; a clean commit passes; with mise off `PATH` the hook exits 1 with the hint before lint-staged runs.
- [x] 2.2 Rewrite `.husky/pre-push` as in design D3: the mise check and the exports at the top, the gitleaks line, then the osv-scanner block without its own mise check. **The owner applies the edit with a command the lead hands over; a helper verifies and commits.** Verify in a scratch clone with a local bare remote, running the hook file under `sh -e`: a commit that adds the planted token and skipped the pre-commit hook blocks the push; a merge commit that adds it while resolving a conflict blocks the push; with nothing new the scan reads no commit and the hook exits 0; with mise off `PATH` the hook exits 1 with the hint, whether or not `bun.lock` changed; an unchanged `bun.lock` still runs no osv-scanner scan, and a changed one still only reports.
- [x] 2.3 Update the README section "Working on This Repository": mise is needed for every commit and every push; gitleaks is pinned next to osv-scanner; the command to scan by hand (`mise x -- gitleaks git --redact -v --no-banner --ignore-gitleaks-allow --log-opts="--remerge-diff HEAD"`); how to tell a False positive from a real credential; how to record each (one rule-scoped `[[allowlists]]` entry in `.gitleaks.toml`; revoke and rotate first, then the fingerprint under `# revoked YYYY-MM-DD: <provider, reason>` in `.gitleaksignore`, the credential removed from the files in the same pull request, and a squash merge, never a rebase merge); inline allow comments have no effect; history is never rewritten. Replace the sentence that says the push fails without mise only when the branch changes `bun.lock`. Verify that the documented command runs as written and `bun run lint:oxfmt` passes.

## 3. CI

- [x] 3.1 In the `main` job of `ci.yml`, add `fetch-depth: 0` to the checkout and the three steps of design D4 between the checkout and the "CVE scan scope" step. Verify that every `uses:` is pinned by SHA with a `# vX.Y.Z` comment, that the SHA and the mise version equal those in `.github/actions/osv-scan/action.yml`, that the guard's command exits 1 with its error line when run by hand in a scratch copy without `mise.lock`, and that `bun run lint:oxfmt` passes.
- [x] 3.2 Add the "Require mise.lock" and "Install mise and gitleaks" steps of design D4 to `pullfrog.yml` before "Run agent", under a comment that says the steps are not part of the generated file and that the pre-commit hook needs mise (design D5). Verify that the file parses as YAML and `bun run lint:oxfmt` passes.
- [x] 3.3 Verify on the pull request: the `main` log shows a locked install of gitleaks only, then a Secret scan whose log reports no leaks and a count of commits scanned close to `git rev-list --count --no-merges HEAD`, older commits than the pull request's base included (387 scanned against 389 on 2026-12-08), not the handful a history cut at the base would give; the CVE gate also runs, because `ci.yml` changed, and passes; `main`, `test` and `audit` are green.

## 4. Integration checks

- [x] 4.1 `bun install --frozen-lockfile`, `bun run lint:oxfmt`, `bun run lint:fallow`, `bun test`, `openspec validate add-gitleaks-secret-scan --strict` and `openspec validate --changes --no-interactive` pass on the final commit.
- [x] 4.2 From this checkout, with the new hooks installed, a commit and a push of the final state pass both hooks, and the pre-push output shows the Secret scan before the lockfile comparison.

## Workflow follow-up

- Merge the pull request as a squash merge.
- After merge: confirm that the push run of `ci.yml` on `main` scans the full history and passes.
- After merge: dispatch a Pullfrog run that commits, and confirm its commit passes the pre-commit hook.
- After merge: confirm that the next `cve-scan.yml` run still passes now that its install also downloads gitleaks.
- Archive the change once the post-merge checks are done.
- Not in this change: the README text about committing from the chezmoi source directory (agentic-task-6c2p.111).
