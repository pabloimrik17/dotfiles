# Design

## Context

See proposal.md for motivation. State measured on 2026-12-06, nothing upgraded:

|           | Intel personal Mac (reference host) | Work Mac (arm64) |
| --------- | ----------------------------------- | ---------------- |
| gh        | 2.100.0, pinned                     | 2.101.0, pinned  |
| worktrunk | 0.77.0, pinned                      | 0.77.0, pinned   |

- Brew on the Intel Mac still offers the snapshot targets, gh 2.106.1 and worktrunk 0.83.0.
- The Intel Mac builds both from source. gh needs go, and go 1.27.4 is current. worktrunk needs rust:
  0.83 requires Rust 1.99, the Intel Mac has 1.99.1, and brew offers 1.100.1 with no bottle.
- The worktrunk Claude Code plugin comes from the `max-sixty/worktrunk` marketplace with
  `autoUpdate`, so it follows upstream `main` (728c677, 2026-12-04), not the frozen binary. Its hooks
  run `wt config plugins claude hook`, which exists from 0.81; wt 0.77.0 exits 2 with
  `unrecognized subcommand 'hook'`. The `WorktreeCreate` and `WorktreeRemove` hooks have no
  `|| true`, so `claude --worktree` fails on both Macs today, and the activity-marker hooks fail
  silently. The plugin at tag v0.77.0 runs only `config state marker`, `switch --create --no-cd
  --format=json` and `remove --foreground`, which 0.77 and 0.83 both accept.
- The session's permission classifier refused to run the downloaded 0.83.0 binary in a scratch
  repository. The dossier rests on the release notes and the v0.83.0 source; checks that need the
  binary run in the apply.

## Goals / Non-Goals

Goals:

- Both Macs on gh 2.106.1 and worktrunk 0.83.0, pinned, with no drift warning.
- `claude --worktree` works again.
- No consumer breaks: monolab, DATF, ghd-aoe, and our hooks and aliases.
- The five improvements chosen in the Inbox land with the upgrade.

Non-Goals:

- go and rust stay as they are (rule R1).
- No DATF code change in this cycle; `gh event listen` waits in agentic-task-k7jc.
- gh expiring tokens, the Codex and Pi worktrunk plugins, experimental `wt switch --path`.

## Decisions

Answers from the Inbox thread "Brew 2026-12 · GitHub and worktrees", 2026-12-06.

1. **The Claude Code plugin stays on upstream `main`.** Pinning the marketplace to tag v0.77.0
   would fix `claude --worktree` before the upgrade, since that tag only calls commands 0.77 and
   0.83 both accept. `main` was chosen to keep upstream fixes; the upgrade ends the breakage.
   Standing risk: the plugin can get ahead of the frozen binary again. The new
   `worktrunk-claude-plugin` requirement makes every brew cycle check it.
2. **monolab's guard merges before either host upgrades (rule R3.2).** It is DATF's form:
   `if git symbolic-ref -q HEAD >/dev/null; then validate-branch-name; fi`. On 0.77 HEAD stays
   attached, so the check still runs; on 0.83 a squash commit skips it. husky runs the hook from
   the working tree, so a branch cut before the guard keeps the old hook. Before `wt merge` or
   `wt step squash` on such a branch, merge or rebase `develop` into it. Today that means
   `monolab.feature-qup-infra` and `monolab.feature-investlab-portfolio-instruments`.
3. **`sync-claude` takes a lock and a temp file of its own.** The lock is the file
   `$BASE_WT/.claude/.sync-claude.lock`, created under `set -C` (an `O_EXCL` open) with a bounded
   retry: macOS ships no `flock(1)`, and uutils' `mkdir`, the default on recent Ubuntu, is not
   atomic. The temp file comes from `mktemp` in the same directory, so `mv` stays a
   rename. A trap removes both on any exit the shell can catch. The first-time copy runs under the lock too and
   checks again whether the base has a file, so the second of two concurrent removals merges
   instead of overwriting. A lock left by a killed run makes later merges warn and skip; the
   warning names the file to delete. The hook becomes a multi-line script, like
   `install-deps`.
4. **`wtlog` uses `{{ args[0] | default("") }}`.** It renders the same on 0.77 and 0.83.
5. **One dotfiles PR, after both hosts upgrade.** Between the upgrade and the merge, `wt wtlog`
   with no argument prints a template error instead of its usage line, and `wt step prune` must
   not run. Nothing else breaks on 0.83 with today's config: the commit templates print
   `target_branch` and `commit_details`, which are bound (empty) for plain commits too
   (`src/llm.rs` 664 and 688), and `save-base` already uses `default()`.
6. **The `.nx/` subdirectory excludes go after a check.** In monolab, with `.nx/cache/` and
   `.nx/workspace-data/` populated, `wt step copy-ignored --dry-run` runs against a copy of the
   config without the two entries. If either directory shows up, the entries stay and the
   copy-ignored delta is dropped from this change.
7. **`#:schema` line.** Adopted for Taplo and Tombi; WebStorm probably ignores it.
8. **The install script installs the OpenCode plugin.** It runs
   `wt config plugins opencode install --yes` rather than shipping a chezmoi copy, so the file
   always matches the installed `wt`. The script embeds `BREW_VERSIONS`, so a new worktrunk row
   re-runs it. `dot_config/opencode` is not an `exact_` directory, so chezmoi leaves
   `plugins/worktrunk.ts` alone. With the plugin, OpenCode ignores its `worktree.directory`
   setting and starts new branches from the default branch.
9. **Manual.** New rows: recovering work from `refs/wt-backup/<branch>`, `wt merge --branch`,
   `wt switch -`. Corrected: `wt create` → `wt switch --create`, `wt commit` → `wt step commit`,
   `wt cd` → `wt switch`, in the table and in the "Isolated feature work" flow. `wt step <alias>`
   stays if 0.83 runs it.
10. **Intel build gate.** gh builds with go (1.27.4, current) and worktrunk with rust (needs 1.99;
    1.99.1 is installed, brew offers 1.100.1 with no bottle). Each upgrade starts with a
    dry-run. If it lists go or rust, pin the package again, stop and ask in the thread.
11. **Runtime checks happen in the apply.** The permission classifier refused to run the 0.83
    binary in a scratch repository during the review. The apply checks the following on the
    Intel Mac before touching the work Mac:
    - `wt config update --output=-`;
    - every template: commit, squash, the aliases, and the hooks through a scratch create and
      remove;
    - DATF's switch and remove JSON;
    - ghd-aoe's path line;
    - the plugin hooks.
12. **Not adopted.**
    - gh expiring tokens: preview, and gh-dash, gh-enhance and gh-stack were not checked for
      refresh. Revisit when the feature leaves preview.
    - `wt switch --path`: experimental.
    - `[switch.picker] preview = false`: the picker keeps its preview, which the config pages
      through `delta`.
    - `gh event listen` goes to agentic-task-k7jc, blocked until Event Streams is enabled for the
      account.


## Changelog dossier

Classes: adopt, simplify, remove a workaround, breaking, nothing to do.

### gh 2.100.0 → 2.106.1

Read: GitHub releases v2.101.0 to v2.106.1 (11), and PRs cli/cli#14450, cli/cli#15077 and
cli/cli#15223 for detail.

| Finding | Version | Class | Lands |
| --- | --- | --- | --- |
| 4 advisories: symlinked download targets, `attestation verify` ref and workflow matching, `skill search` option injection | 2.102.0 | nothing to do; the upgrade fixes them | tool |
| 7 advisories: C1 control characters in `api` and `repo read-file`, debug logs, codespace ports and jupyter, `agent-task view --log`, `skill update` from another repository, skill text | 2.106.0 | nothing to do; the upgrade fixes them | tool |
| Expiring, auto-refreshing OAuth tokens (preview): `gh auth login --expiring` or `gh config set expiring_credentials enabled`; `gh auth login` hints at it | 2.103.0, 2.103.1 | not adopted (decision 12) | host config |
| `gh event listen` and `gh event subscription` (preview, wait list). This account gets 403 "not enabled" (checked 2026-12-06) | 2.105.0 | adopt: agentic-task-k7jc, blocked until access | DATF |
| Hints suggesting `gh event listen` after `pr create`, `pr view`, `run view`, `run watch` and `api …/pulls/N`: on stderr, only for detected agents, only when subscriptions are enabled (24 h cached probe) | 2.105.0, 2.106.1 | nothing to do: stderr only, off for this account | DATF |
| `--attach` credential checks move to the server | 2.103.2 | nothing to do: DATF attaches with a user OAuth token and matches no gh error text | DATF |
| `gh auth logout` revokes the token and clears saved HTTPS git credentials; `--no-revoke` keeps the old behaviour | 2.106.0 | nothing to do: each Mac has its own token; nothing scripts a logout | tool |
| `gh repo delete` asks again before deleting private forks, even with `--yes` | 2.104.0 | nothing to do: not scripted | tool |
| Device code copied to the clipboard by default | 2.101.0 | nothing to do | tool |
| `gh.Credential` refactor; nothing changes on disk until expiring tokens are enabled, so a downgrade stays possible | 2.103.0 | nothing to do | tool |
| glamour v2, extension browse on Bubble Tea, faster start, `repo garden` removed, multi-account migration retired | 2.101.0, 2.103.0 | nothing to do | tool |

Consumers: DATF requires 2.99.0 and none of its commands changed. The install script's
`gh skill list --scope user --json skillName` and `gh skill install … --force` keep their flags in
2.106.1. `claude-plugins/experiments/scripts/lib/github.mjs` runs only `gh --version` and `gh api`.
monolab's `GH_TOKEN=$(gh auth token)` is a one-shot read. git's credential helper is osxkeychain.

### worktrunk 0.77.0 → 0.83.0

Read: GitHub releases v0.78.0 to v0.83.0 (6), and the v0.83.0 source for every JSON shape or flag a
consumer reads.

| Finding | Version | Class | Lands |
| --- | --- | --- | --- |
| Claude Code plugin needs `wt config plugins claude hook` (0.81); `/wt-diff` pane (0.82) | 0.81, 0.82 | breaking today, fixed by the upgrade (see Context) | dotfiles |
| Hook context on stdin: keys renamed (0.78), then no JSON at all (0.81) | 0.78, 0.81 | nothing to do: no hook of ours reads stdin | — |
| Retired template variables (`repo_root`, `worktree`, `main_worktree`, `main_worktree_path`, `commits`) migrate on load | 0.78 | nothing to do: the config already uses the new names | dotfiles |
| MiniJinja 3 with semi-strict undefined: printing an undefined value fails | 0.81 | breaking: `wtlog` prints `{{ args[0] }}`, so with no argument worktrunk fails before the alias's usage line. The commit templates and `save-base` are safe (decision 5) | dotfiles |
| Commit hooks run on a detached HEAD while squashing (`wt merge`, `wt step squash`) | 0.80 | breaking: monolab's pre-commit runs `validate-branch-name` with no guard; on a detached HEAD git-local-info finds no branch and it exits 1. DATF already skips it when `git symbolic-ref -q HEAD` fails | monolab |
| `wt step prune` runs pre-remove hooks concurrently | 0.81 | breaking: `sync-claude` writes a fixed `$BASE_WT/.claude/settings.local.json.tmp`, so two worktrees with one base race | dotfiles |
| Directory patterns in `[step.copy-ignored] exclude` cover ignored files beside tracked ones (worktrunk#4406) | 0.81 | remove a workaround: `.nx/cache/` and `.nx/workspace-data/` become redundant with `.nx/` | dotfiles |
| `wt switch --format=json` prints one result after execution | 0.82 | nothing to do: `action` (`created`, `existing`, `already_at`) and `path` are unchanged since 0.77 | DATF |
| `wt remove --no-delete-branch --foreground --format=json` | — | nothing to do: all present in 0.83 | DATF |
| `wt switch --no-cd -x` runs the program in the worktree | 0.79 | nothing to do: DATF uses `--no-cd` without `-x`; ghd-aoe uses `-x pwd` without `--no-cd` | — |
| `wt config state logs --format=json`: `branch` holds the real name; `hook_type` is null for internal entries | 0.80 | nothing to do: `wtlog`'s jq reads `source`, `hook_type`, `name` and `path` | dotfiles |
| Rebases pass `--no-update-refs` | 0.79 | nothing to do: `rebase.updateRefs` is not set | — |
| One system config path per platform; macOS stops reading `/etc/xdg` | 0.81 | nothing to do on the Intel Mac (neither path exists); the apply checks the work Mac | host config |
| `wt step commit` and `wt merge --no-squash` stage, run hooks, stage again | 0.81 | nothing to do: the lint-staged hooks read the index | monolab, DATF |
| `wt remove --force` backs up to `refs/wt-backup/<branch>`; squashes print a recovery command | 0.81, 0.82 | adopt: manual | dotfiles |
| `wt merge --branch`, `wt switch -` returns to the previous worktree, experimental `wt switch --path` | 0.81 | adopt: manual for `--branch` and `switch -`; `--path` not adopted | dotfiles |
| `#:schema` line for Taplo and Tombi completion | 0.83 | adopt | dotfiles |
| OpenCode worktrees go through worktrunk after `wt config plugins opencode install` | 0.81 | adopt: install script | dotfiles, host config |
| `[switch.picker] preview = false` | 0.81 | not adopted (decision 12) | dotfiles |
| Codex activity hooks move to `worktrunk-markers`; `wt config plugins pi` targets Pi | 0.78, 0.82 | nothing to do: neither plugin is installed | — |
| SSH remotes on a non-default port need port-qualified approvals | 0.82 | nothing to do: every remote uses port 22 | — |
| Removal never deletes locked, nested or untracked-only worktrees; foreground hooks run in the shell's job group; faster `wt list`; CI status skips unpushed branches | 0.78–0.83 | nothing to do | — |

Consumers: DATF `plugins/autonomous/src/workspace/worktrunk.ts`; ghd-aoe `prepareWorktree`
(`wt -C <repo> switch pr:N -x pwd -- -P`, last stdout line); agentic-task `.config/wt.toml`
(exclude only); the Claude Code plugin. The gh-dash bindings `b` and `B` that ran `wt -x` were
removed on 2026-10-02, so item 1 of agentic-task-4wv checked bindings that no longer exist; it
was dropped on 2026-12-06. Hooks that read the branch, swept on the Intel Mac on 2026-12-06:
monolab and its two worktree checkouts run `validate-branch-name` unguarded; DATF guards it;
the dotfiles, kinkoi-project and agentic-task hooks read no branch. The apply sweeps the work Mac.
