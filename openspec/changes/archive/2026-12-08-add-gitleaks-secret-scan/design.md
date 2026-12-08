# Design

## Context

- `add-osv-cve-gate` (merged in #298, archived by the first commit of this pull request) set up the base this change builds on:
    - `mise.toml` (`min_version = "2026.10.0"`, osv-scanner 2.7.1, lock platforms `linux-x64`, `macos-arm64`, `macos-x64`) and `mise.lock`.
    - `.husky/pre-push`, which needs mise only when the branch changes `bun.lock` and runs osv-scanner report-only.
    - The composite action `.github/actions/osv-scan`. It installs mise with `jdx/mise-action` v5.2.8 (`version: 2026.11.8`, `cache: false`, no `install_args`), so it installs every tool in `mise.toml`.
    - `cve-scan.yml`, which runs that action on every push to `main`, daily and on dispatch.
- `.husky/pre-commit` is one line, `bunx lint-staged --config lint-staged.config.ts`. It does not use mise.
- `ci.yml` has two jobs: `test` (macOS, not required) and `main` (Ubuntu, required by the "Protected branches" ruleset together with `audit`). `main` checks out one commit. On a pull request its "CVE scan scope" step runs `git fetch --no-tags --depth=1 origin "$BASE_SHA"`.
- Measured on 2026-12-08 with gitleaks 8.30.1 at `origin/main` `ddb73d8`:
    - `main` has 389 commits; the scan read 384 of them (10.8 MB) in 0.3 s and found nothing.
    - The 23 remote branches and the 259 pull request heads are clean, and so is the working tree.
    - No file holds a `gitleaks:allow` comment.
    - Measured again the same day after `main` moved to `ada11f1`, on this branch with its two commits: 387 of 392 commits read (10.9 MB) in 0.5 s, nothing found.
- GitHub secret scanning and push protection are on, with 0 alerts. Administrators can always bypass the ruleset: 40 of the last 150 first-parent commits on `main` were pushed without a pull request.
- Five files are age-encrypted (one of them binary). The scan reads their ciphertext only.
- `pullfrog.yml` checks out the repository and runs the Pullfrog agent. The agent runs `bun install --frozen-lockfile` on the runner (seen in the run of 2026-12-08), and that runs `husky`, so the hooks are installed there. The runner has no mise.

## Goals / Non-Goals

**Goals:**

- Hooks and CI run the same pinned gitleaks with the same `.gitleaks.toml` and the same flags.
- Each kind of exception is recorded in one file, in a form that cannot hide a new leak.
- The scan blocks from the first commit, because the history is clean today.
- The required check stays `main`: no new job and no ruleset change.

**Non-Goals:**

- SARIF upload. GitHub secret scanning already feeds the Security tab, and every Secret scan finding blocks until it is handled.
- A scheduled Secret scan (see D4).
- Renovate configuration. Its mise manager is on by default and already manages `mise.toml`.
- Rewriting history.
- An ADR.

## Decisions

### D1. gitleaks 8.30.1 pinned in `mise.toml` and locked in `mise.lock`

`mise.toml` gains `gitleaks = "8.30.1"` under `[tools]`; mise resolves it to `aqua:gitleaks/gitleaks`. `mise lock` adds its URL and checksum for the three lock platforms and leaves the osv-scanner entries as they are.

gitleaks is feature-frozen and still gets security patches. Whether to move to Betterleaks is spike agentic-task-6c2p.48, not this change; Betterleaks v1 reads `.gitleaks.toml` unchanged, so a later switch touches only the `mise.toml` entry.

### D2. Two exception files, one per kind, both created now

- **`.gitleaks.toml`** extends gitleaks' default rules and records each False positive as one `[[allowlists]]` entry:

    ```toml
    [[allowlists]]
    description = "False positive: <why the matched text is not a credential>"
    targetRules = ["<the one rule that matched>"]
    regexes = ['''<regex on the captured value>''']
    ```

    A regex on the captured value (the default target; `regexTarget = "match"` tests the whole match) still matches after the text moves, and `targetRules` keeps it from silencing any other rule. No entry is keyed on a line or a commit. An entry may name a path to narrow its regex, and then it also carries `condition = "AND"`: measured with gitleaks 8.30.1, an entry with `regexes` and `paths` and no `condition` skips every match of the rule in that path, whatever the regex says, which is a path in place of the regex.

- **`.gitleaksignore`** records each Revoked secret as the fingerprint gitleaks prints, `<commit>:<file>:<rule>:<line>`, under a line `# revoked YYYY-MM-DD: <provider, reason>`. A fingerprint names one commit, so the same credential added in a new commit fails again. A fingerprint without the commit would skip that file, rule and line in every commit, so it is never written.

- **Both files exist from the start**, with no exception in them, as a record for whoever meets the first finding. Their header comments are quoted in tasks.md.

- **`.gitleaks.toml` is never empty.** Measured with gitleaks 8.30.1: a `.gitleaks.toml` that is empty or holds only comments loads no rules, and the scan reports no leaks on a planted token. `[extend]` with `useDefault = true` stays in the file always. A comment-only `.gitleaksignore` does not change the scan result (measured).

- **No inline allow comments.** Every command carries `--ignore-gitleaks-allow`, the by-hand command in the README included. An inline comment would be a third place for exceptions, with no reason next to it and no rule scope.

- **A Revoked secret needs a squash merge.** The pull request that records it also removes the credential from the files. A squash merge gives `main` one commit that never adds the credential. A rebase merge replays the commit that added it under a new id, which the fingerprint does not name, and the full-history scan of `main` then fails.

- **chezmoi.** The two files sit at the root of the chezmoi source directory and need no `.chezmoiignore.tmpl` entry: chezmoi ignores source files whose names start with a dot. Checked with `chezmoi managed` on a scratch copy that held both files: it lists neither.

gitleaks loads `.gitleaks.toml` and `.gitleaksignore` from the scanned directory, so no command needs a `--config` flag.

Alternative considered: fingerprints for False positives. Rejected: a fingerprint carries a commit and a line, so it covers one occurrence and breaks when the text moves.

### D3. Hooks call gitleaks directly through mise

`.husky/pre-commit`:

```sh
if ! command -v mise >/dev/null 2>&1; then
  echo "pre-commit: mise is not on PATH and the git hooks need it; install it with: brew install mise" >&2
  exit 1
fi
# With auto-install off, mise x runs any same-named binary on PATH instead of the pinned one.
export MISE_EXEC_AUTO_INSTALL=true MISE_AUTO_INSTALL=true
bunx lint-staged --config lint-staged.config.ts
mise x -- gitleaks git --pre-commit --staged --redact -v --no-banner --ignore-gitleaks-allow
```

- The mise check comes first, so a commit without mise fails before lint-staged rewrites anything.
- gitleaks runs after lint-staged, so it reads the index as oxfmt left it. `--staged` reads only the index.
- `-v` prints the rule, file and line. Without it gitleaks reports only a count.

`.husky/pre-push` moves the mise check and the two exports to the top, out of the osv-scanner branch, and runs gitleaks before the lockfile comparison:

```sh
if ! command -v mise >/dev/null 2>&1; then
  echo "pre-push: mise is not on PATH and the git hooks need it; install it with: brew install mise" >&2
  exit 1
fi
# With auto-install off, mise x runs any same-named binary on PATH instead of the pinned one.
export MISE_EXEC_AUTO_INSTALL=true MISE_AUTO_INSTALL=true
mise x -- gitleaks git --redact -v --no-banner --ignore-gitleaks-allow --log-opts="--remerge-diff HEAD --not --remotes"
# Husky runs hooks under sh -e, so status 1 from git diff would abort the hook unless captured.
lockfile_changed=0
git diff --quiet origin/main...HEAD -- bun.lock 2>/dev/null || lockfile_changed=$?
case $lockfile_changed in
0) ;;
1)
  mise x -- osv-scanner scan source -L bun.lock --config osv-scanner.toml ||
    echo "osv-scanner reported findings or an error; the push continues and CI decides."
  ;;
*)
  echo "Could not compare bun.lock with origin/main, so osv-scanner was skipped."
  echo "Scan by hand: mise x -- osv-scanner scan source -L bun.lock --config osv-scanner.toml"
  ;;
esac
```

- `HEAD --not --remotes` selects the commits no remote-tracking branch has. When nothing is new, gitleaks scans nothing and exits 0.
- `--remerge-diff` shows what each merge commit changed relative to an automatic merge, so a credential added while resolving conflicts is scanned. It needs git 2.36 or newer.
- Husky runs hooks under `sh -e`, so a finding from gitleaks stops the hook and blocks the push. The osv-scanner block keeps its `||`, so it stays report-only.
- The hook looks at `HEAD`, not at each ref being pushed. CI is the authority.

Hooks run only where `bun install` has run, and the owner commits only from such checkouts, never from the chezmoi source directory under `~/.local/share/chezmoi`.

Alternative considered: gitleaks as a lint-staged task. Rejected: lint-staged hands file lists to its tasks, and gitleaks reads the index itself.

### D4. CI scans the full history inside `main`

The `main` job of `ci.yml` changes in two places. Its checkout gains `fetch-depth: 0` (no `filter`, `persist-credentials: false` stays). Three steps follow the checkout, before the "CVE scan scope" step:

```yaml
- name: Require mise.lock
  run: |
      test -f mise.lock || { echo "::error::mise.lock is missing, so gitleaks cannot be installed locked."; exit 1; }

- name: Install mise and gitleaks
  uses: jdx/mise-action@d5574b52816a478f9d4e6529a3f6ff17a8a36785 # v5.2.8
  with:
      version: 2026.11.8
      cache: false
      install_args: gitleaks

- name: 🔍 Secret scan
  run: gitleaks git --redact -v --no-banner --ignore-gitleaks-allow --log-opts="--remerge-diff HEAD"
```

- **Inside `main`, not a new job.** The ruleset requires `main`, and this workflow has no aggregator job. A new job would need a ruleset change to be required. The test job stays shallow.
- **Before the CVE scan scope step.** That step's `git fetch --depth=1` of the base commit turns the full clone into a shallow one cut at the base: in a scratch repository with git 2.54.0, a full clone of five commits walks only three after fetching its third commit that way. The Secret scan must read the history before that happens. It also makes a leaked credential fail the job at its earliest step. The CVE gate still runs before Bun is installed, as its spec requires.
- **Full history every time.** The scan costs under a second. A range scan misses a gitleaks bump or a narrowed `.gitleaks.toml` that now matches an old commit, commits that skipped the hooks, and the 389 commits that predate the scan. It also needs no range logic.
- **`--log-opts="--remerge-diff HEAD"`, not the default.** gitleaks' default log options include `--all`, and a full clone fetches every branch, so the default would also scan unmerged branches such as Renovate's. `HEAD` is the merge commit on a pull request and the pushed commit on a push.
- **No cron.** The result changes only when the history, `.gitleaks.toml`, `.gitleaksignore` or the pinned gitleaks changes, and each of those arrives through a pull request or a push that `main` already scans.
- **Same action pin as the CVE gate.** The step uses the `jdx/mise-action` SHA and the mise version of `.github/actions/osv-scan`, and `cache: false`, so every run downloads gitleaks and checks it against `mise.lock`.
- **The lock guard is repeated, not shared.** `jdx/mise-action` adds `--locked` only when `mise.lock` exists, so without the "Require mise.lock" step a missing lock would install gitleaks unchecked. The same guard inside the scan action runs only when the CVE gate scans; the Secret scan runs on every run and needs its own. `install_args: gitleaks` installs only gitleaks, which keeps the `cve-gate` scenario true that an unrelated pull request installs no osv-scanner.
- **The CVE gate now downloads gitleaks too.** The composite action has no `install_args`, so once gitleaks is in `mise.toml` every CVE scan (in `main` when in scope, and in `cve-scan.yml`) also installs it, checked against `mise.lock`. This is accepted: it costs a few seconds and changes no result. Narrowing the action with `install_args: osv-scanner` is a one-line follow-up.
- **No new permission.** The scan needs `contents: read`, which `main` already has.

### D5. Pullfrog installs mise before the agent runs

`pullfrog.yml` gains the same "Require mise.lock" and "Install mise and gitleaks" steps before "Run agent". The `git-hooks` requirement "The hooks require mise" states the rule. Without it, a commit by the agent would stop at the pre-commit hook with the mise hint, because the agent's `bun install` installs the hooks on a runner that has no mise. The file's header says to edit only where indicated, so the steps carry a comment saying they are not part of the generated file and why they are there.

## Risks / Trade-offs

- [A gitleaks bump adds a rule that matches an old commit] → The Renovate pull request fails its `main` check. Record the match as a False positive, or revoke it and record it as a Revoked secret, on that branch. This is the intended behaviour of the full-history scan.
- [A merge commit with three or more parents adds a credential] → `git log --remerge-diff` prints no added lines for such a merge: it writes a warning and exits 0 (measured with git 2.56.1), so the Secret scan does not find a credential added only there. No such merge exists in this repository's history, and GitHub does not create one when it merges a pull request. README states the limit; the guard is decided in agentic-task-6c2p.116.
- [Committing now needs mise] → The hint names the install command, and the README already requires mise for pushing a lockfile change. The README section is updated in this change.
- [A direct push to `main` skips the pull request] → The pre-push hook scans it before it leaves, and the `main` job scans it after it lands. A finding there cannot be blocked any more: the credential is public, so it is revoked and recorded.
- [The scan cannot see inside the five age-encrypted files] → Their plaintext exists only in the home directory, never in the repository. A plaintext secret staged by mistake is what the scan is for.
- [The required check depends on one more download] → gitleaks comes from its GitHub release on every run. A failed download fails `main`, and a re-run fixes it, as with osv-scanner today.
- [mise start-up adds time to every commit] → `mise x` with the tool already installed took 0.05 to 0.26 s here, next to lint-staged's own run.
- [Some overlap with GitHub push protection] → The two are complementary. Push protection covers provider tokens on GitHub's side at the push. gitleaks runs before the commit exists and covers patterns GitHub does not.
- [The Pullfrog template is regenerated and drops the mise steps] → The comment marks them as local; a dropped step shows as a failed agent commit.

## Migration Plan

One pull request. Its first commit archives `add-osv-cve-gate`, its second holds this proposal, and the implementation follows after the owner's review. Its own CI run is the proof: `main` scans the full history and passes.

Rollback: remove the three steps from `main` and the gitleaks line from each hook, or revert the pull request.
