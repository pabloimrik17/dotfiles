# chezmoi upgrade review: v2.72.1 → v2.74.2

Intel has v2.72.1 and the work Mac has v2.72.2. Every release in the range is low-risk for the hosts. The one real breakage is in the next, unreleased chezmoi version: it will break the repo's CI on every pull request, whether or not you upgrade the hosts.

**Sources read:** the GitHub release notes for all 8 releases, every non-dependency commit in the range (153 total, from a read-only clone at `/private/tmp/claude-501/s/473919425965/scratchpad/chezmoi-src/chezmoi`), the commits on master after v2.74.2, and the Homebrew formula and its history. Nothing in the repo was edited and nothing was installed.

**Newer version:** none. v2.74.2 is still the latest release on 2026-12-07. The unreleased master changes are listed in their own section below.

## Per-release table

| Version | Date | Items read | Findings |
|---|---|---|---|
| v2.72.2 | 2026-09-13 | notes (2 features) and commits, including the docs fix ce82682e | nothing-to-do |
| v2.73.0 | 2026-09-28 | notes (2 features, 3 docs) | new `push` command: candidate |
| v2.73.1 | 2026-10-11 | notes (6 fixes, 2 docs), plus internal type refactors fb307c6e and 8979dbf1 | state-file format still compatible; check after upgrade |
| v2.73.2 | 2026-10-17 | notes (4 fixes), plus the Remove→Absent rename 8829a4cc | nothing-to-do |
| v2.73.3 | 2026-10-20 | notes (built with Go 1.27.3 for a security fix) | the fix reaches Intel through Homebrew's rebuild |
| v2.74.0 | 2026-11-01 | notes (8 features, 1 fix, 4 docs), plus commit-level 1bf7ac2f | builtin age permission check (conditional); `remove` command removed (not used); Skip-conflicts (candidate) |
| v2.74.1 | 2026-11-10 | notes (3 fixes), plus 33f757c7 | `init --apply` fixes: not used |
| v2.74.2 | 2026-11-22 | notes (3 fixes), plus commit-level 8d00a0e5 and 5c8922c1 | `push` now always pushes; `chezmoi git` no longer creates the source dir; `doctor --check` (candidate) |

Release URLs follow the pattern `https://github.com/twpayne/chezmoi/releases/tag/vX.Y.Z`. Commit URLs are `https://github.com/twpayne/chezmoi/commit/<sha>`.

## Findings, by importance

1. **Breaking, in the next release (unreleased, master e217c6a1)**
   - **Change:** `chezmoi age-keygen` loses `--convert`/`-y` and `--pq`, accepts no arguments, and always generates a post-quantum identity. Builtin age then accepts `age1pq1…` recipients and still accepts X25519 ones.
   - **Evidence:** `tests/plugin-configs.test.ts:162-164` calls `age-keygen --output` and then `age-keygen --convert`. `.github/workflows/ci.yml:29` runs `brew install chezmoi` with no version pin, so CI will fail on the first release that contains this commit.
   - **Lands in:** dotfiles tests. One possible fix is to read the recipient from the `# public key:` line of the generated identity file. CI doesn't install `age`, so the standalone `age-keygen -y` isn't available there.
   - **Uncertain:** commit ee5a44c4 suggests age 1.4.0 prints a warning when encrypting to an X25519 recipient. I did not read the age 1.4.0 notes. No repo test expects empty stderr from a chezmoi encrypt call (the only empty-stderr checks are in the worktrunk, ghd-aoe and terminal-notifier tests). The same warning could reach the hosts when the `age|1.3.2` pin in `.chezmoitemplates/brew-versions` is bumped.
   - **URL:** https://github.com/twpayne/chezmoi/commit/e217c6a1

2. **Breaking only on a fresh machine (v2.74.0, da3406f7): builtin age now refuses an identity file readable by group or others.**
   - **Hosts today:** this check only applies to the builtin age. chezmoi uses the `age` program whenever it is on PATH, and decides once at startup (`internal/cmd/config.go:2888,3137`). `chezmoi doctor` on Intel shows `age-command found /usr/local/bin/age, version 1.3.2`, and `key.txt` is `-rw-------`. So there is no effect now.
   - **Fresh machine (inferred, not run):** the first `chezmoi apply` comes right after `brew install chezmoi` (README:128). `age` is only installed later by `run_onchange_install-packages.sh.tmpl:171`, so that whole first run uses builtin age. A `key.txt` with group or world bits then fails with "identity file has group and/or world permissions".
   - **Docs:** README:120 already says "mode `0600`", so it is correct; that line is now required, not just good practice. `openspec/specs/chezmoi-encryption/spec.md:25` doesn't require the mode and calls the recipient X25519. Both are natural items for the OpenSpec proposal.
   - **Not checked:** the `key.txt` mode on the work Mac.
   - **Tests:** the plugin-configs tests use `--use-builtin-age=true` with a key file chezmoi writes as 0600. Main CI run 47915289301 poured chezmoi 2.74.2 (arm64_tahoe bottle) and passed. That was on arm64 macOS 26 without the age program, so it only covers builtin age.
   - **Lands in:** dotfiles (spec, README wording) and live host config (work Mac `key.txt`).
   - **URL:** https://github.com/twpayne/chezmoi/commit/da3406f7

3. **Breaking, but not used (v2.74.0, e5ae3193): `chezmoi remove`/`rm` removed.** The only match in the repo is prose on `.chezmoiremove:1`. `.chezmoiremove` itself only had an internal rename (8829a4cc). Nothing-to-do.

4. **State-file compatibility (v2.73.1, fb307c6e and 8979dbf1).** Entry-state and script-condition types changed from strings to integers. `internal/chezmoi/entrystate.go` still writes and reads the same strings, so `chezmoistate.boltdb` stays compatible. `run_once_`/`run_onchange_` scripts should not re-run and no false conflict prompts are expected. Verified in the source, not run.
   - **After upgrading, check:** `chezmoi apply --dry-run --verbose` lists no pending scripts, and `chezmoi status` matches a baseline taken before the upgrade.

5. **The external consumer (DATF `chezmoi data`): nothing-to-do.**
   - `datacmd.go` has no changes in the range, the template data is assembled the same way, and the `--format` flag is unchanged.
   - The parser in `daily-agentic-task-force/plugins/autonomous/src/select/machine-scope.ts:15,30-46` reads only `machineType` and ignores other keys.
   - The live `~/.config/chezmoi/chezmoi.toml` has only `[age]` and `[data]`, matching `.chezmoi.toml.tmpl:6-10`.
   - The hostname change (8d10962e) only affects `.chezmoi.hostname`, which neither the repo nor DATF reads.
   - Verified in the source, not run against 2.74.2.

6. **Template functions and config prompts: nothing-to-do.**
   - The repo uses `promptStringOnce`, `promptChoiceOnce` (`.chezmoi.toml.tmpl:1-4`), `get`, `default`, `quote`, `eq`/`ne`/`not`, `list`, `range`, `printf`, `regexFind`, `include`, `includeTemplate`, `template`, `fail`, `.chezmoi.os`/`.arch`/`.homeDir`.
   - The only template functions that changed in the range are `shellQuote` and the keepassxc and gopass functions, none of which the repo uses. Commit 33f757c7 (sprout removal) touched only the developer tool, not the registered functions.
   - `tests/support/render-template.ts` runs the real `chezmoi execute-template`, so the green 2.74.2 CI run renders the repo templates for real.
   - The docs at v2.74.2 mark nothing as deprecated (grep), including the singular `age.identity`/`age.recipient` keys.

7. **`modify_` scripts: nothing-to-do.** The code that runs them only had a regex refactor. The behaviour that `dot_claude/modify_settings.json.tmpl:21-34` relies on is unchanged: an empty output with exit 0 removes the target, and a non-zero exit leaves it alone.

8. **Candidate (v2.73.0 and v2.74.2): `chezmoi push`.** It runs add, commit and push with a generated message, has no `-m` option, and since 913d6aa1 pushes even when there is nothing to commit. The generated message wouldn't pass the repo's conventional-commit lint, and the repo works through worktrees and PRs. So it doesn't replace README:255-257. URL: https://github.com/twpayne/chezmoi/commit/1c6895f9

9. **Candidate (v2.74.0, 1ff1bf6b): a `Skip-conflicts` choice in the apply prompt** ("X has changed since chezmoi last wrote it"). It could be added to `docs/manual.html`, which already describes these prompts around lines 4698-4701.

10. **Nothing-to-do: unused features.**
    - `init --apply` fixes (v2.74.1): the README runs `chezmoi init` and `chezmoi apply` as separate steps (README:134, 145), and step 3 needs `gh auth login` first.
    - `chezmoi git` no longer creates a missing source dir (v2.74.2, dc43f851).
    - The `apply --interactive` diff fix (c6778d67): no diff command is configured (`doctor` reports "diff-command not set").
    - The external_, exact_ and `.chezmoidata` fixes: the repo has none of these.
    - Commands promoted from experimental (ssh, docker, gopass, KeePassXC, 1Password Connect): none used.
    - `--include remove` still works.

11. **v2.73.3 (Go 1.27.3 security fix).** This only covers upstream's own release builds. Homebrew builds with its own Go. The current Intel binary was built with **go1.27.1** (`go version -m`), and the upgrade rebuilds it with go 1.27.4. Lands in: the tool itself. **Uncertain:** which CVE the fix addresses.

12. **Candidate (v2.74.2, commit-level, not in the notes): `chezmoi doctor --check <regexp>` and a new `bin-sh` check.** Usable in scripts, for example `--check '^age-command$'`.

13. **Watch (v2.74.0, commit-level 1bf7ac2f): upstream stopped publishing the bare `chezmoi-darwin-amd64` binary.** The `darwin_amd64.tar.gz` is still published, and Intel installs through Homebrew, so nothing-to-do. It is a sign that upstream is de-prioritising Intel macOS.

## Homebrew formula
- **Version:** current stable is **2.74.2** (tap head 6a9d801). Intel has 2.72.1, built from source on 2026-09-12 16:05 UTC.
- **Dependencies:** no runtime dependencies. Build dependency: `go` (1.27.4 is installed). `go.mod` still says `go 1.26.0` with no toolchain line.
- **Build change in the range:** https://github.com/Homebrew/homebrew-core/commit/b97104fef4 (2026-09-12, about an hour after the Intel build) adds `def fetch` (`go mod download`) and `deny_network_access!`. This upgrade will be Intel's first source build under it; network is only needed in the fetch step. The rest of the history is version and bottle bumps, plus `manifest_sha256` added to the bottle block at 2.74.2.
- **Bottles at 2.74.2:** arm64_golden_gate, arm64_tahoe, arm64_sequoia, arm64_linux, x86_64_linux.
  - **There is no x86_64 macOS bottle for any version in the range, Sequoia or otherwise.** Intel builds from source.
  - The arm64_sonoma bottle was dropped with 2.72.2 (https://github.com/Homebrew/homebrew-core/commit/d724497efe). **I couldn't check the work Mac's macOS version;** if it is on Sonoma it also builds from source.
- **Version pin:** chezmoi has no `BREW_VERSIONS` row, so the upgrade changes nothing in the repo by itself.

## Unreleased on master (after v2.74.2)
- **e217c6a1:** post-quantum age by default and the `age-keygen` flags removed. This is the breaking item in finding 1.
- **e91ff0c4 and 771089cd:** `parseJsonc`/`patchJsonc`/`formatJsonc` and `{add,remove,replace}ValueAtPathJsonc` template functions. Candidate to replace the uv/Python JSON merges in `dot_claude/modify_settings.json.tmpl`, `dot_junie/mcp/modify_mcp.json.tmpl` and `dot_config/opencode/modify_private_cli.json`. Any replacement must keep their fail-closed behaviour (failed merge leaves the file untouched) and how they share each file with other programs. The TOML `modify_` script for aoe isn't covered.
- **0f6297b5:** a reworked multiple-choice prompt for no-TTY runs. Not used; the repo uses the single-choice `promptChoiceOnce`.
- **75739798:** a global `--http-cache` flag. Not relevant; the repo has no externals.

## Flagged uncertainties
- Whether age 1.4.0 prints a post-quantum warning.
- The work Mac's macOS version and its `key.txt` mode.
- The fresh-machine ordering in finding 2, which is inferred, not run.
- Which CVE the Go 1.27.3 fix addresses.
- The DATF and state-file conclusions come from reading the source, not from running 2.74.2 on a host.
