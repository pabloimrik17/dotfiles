# Tasks

Run every brew command through `zsh -ic '…'` (rule R10), with `HOMEBREW_NO_AUTO_UPDATE=1` except in
1.1. On the work Mac, work in a tab you open and close in its Dotfiles Rex session (rule R5). Set
`DOTFILES_BREW_SYNC=no` on every `chezmoi update`. No other apply of the cycle runs at the same time
(rule R6). "13 GiB free" means `df -g /System/Volumes/Data` shows at least 13 available. From the
first worktrunk upgrade until the dotfiles PR merges, do not run `wt step prune` (design decision 5).
Use scratch repositories under the scratchpad for every `wt` check that is not in a real repository.

## 1. Before anything changes

- [x] 1.1 On both hosts run `brew update && brew outdated`; confirm brew offers gh 2.106.1 and
      worktrunk 0.83.0. If either moved, review the new releases as in design.md, send anything
      breaking or worth adopting to the inbox thread "Brew 2026-12 · GitHub and worktrees" and
      wait.
- [x] 1.2 Confirm the work Mac is reachable through Rex; if not, stop and ask in the thread
      (rule R4).
- [x] 1.3 On the work Mac record `gh --version`, `wt --version` and
      `ls -l /etc/xdg/worktrunk/config.toml "/Library/Application Support/worktrunk/config.toml"` in
      the thread. If `/etc/xdg/worktrunk/config.toml` exists, stop and ask: 0.81 stops reading it on
      macOS.
- [x] 1.4 On the work Mac, search every repository's `.husky/`, `lefthook`, `.pre-commit-config.yaml`
      and `.git/hooks/` for `validate-branch-name`, `symbolic-ref`, `branch --show-current` and
      `rev-parse --abbrev-ref`, as the review did on the Intel Mac (design.md, Consumers). Report the
      hits in the thread. Each unguarded hook in a repository the work Mac squashes with `wt` needs
      a guard like group 2 before either host upgrades (rule R3.2).

## 2. monolab guard, before any upgrade

- [x] 2.1 In a monolab worktree created with `--base develop`, wrap `validate-branch-name` in
      `.husky/pre-commit` with `if git symbolic-ref -q HEAD >/dev/null; then … fi`. Verify on wt 0.77
      that a commit on a branch named `bad-name` is still rejected and that a commit on a detached
      HEAD (`git switch --detach`) passes the hook.
- [x] 2.2 Open the PR to `develop` and merge it after CI passes; verify `develop`'s
      `.husky/pre-commit` carries the guard.
- [x] 2.3 List in the thread the open monolab branches whose `.husky/pre-commit` lacks the guard
      (`git -C <worktree> grep -c symbolic-ref HEAD -- .husky/pre-commit` finds nothing), with the
      rule from design decision 2: merge or rebase `develop` into one before `wt merge` or
      `wt step squash` on it. On 2026-12-06 that was `monolab.feature-qup-infra` and
      `monolab.feature-investlab-portfolio-instruments`.

## 3. Intel Mac

Before each `brew-upgrade-pinned <pkg>` below, run `brew unpin <pkg> && brew upgrade --dry-run <pkg>`.
If it lists anything besides `<pkg>` (go for gh, rust for worktrunk), run `brew pin <pkg>`, stop and
ask in the thread (design decision 10).

- [x] 3.1 With 13 GiB free, `brew-upgrade-pinned gh`; verify `gh --version` prints 2.106.1,
      `gh auth status` passes, `gh api user --jq .login` prints the account,
      `gh skill list --scope user --json skillName` runs and `brew list --pinned` lists gh.
- [x] 3.2 With 13 GiB free, `brew-upgrade-pinned worktrunk`; verify `wt --version` prints 0.83.0,
      `brew list --pinned` lists worktrunk, `wt config show` reports no warning, and
      `wt config update --output=-` reports nothing to migrate (scenario "Config update finds nothing
      to migrate"). If it migrates anything, stop and report in the thread.
- [x] 3.3 Claude Code plugin: `wt config plugins claude hook --help` exits 0. In a scratch
      repository, `claude --worktree gp4-plugin` starts in a worktree at the configured
      `worktree-path` that `wt list` lists, and leaving the session with removal removes it. The owner
      runs this step if it needs an interactive terminal.
- [x] 3.4 Templates under semi-strict MiniJinja. In a scratch repository with a change,
      `wt step commit --dry-run` renders the prompt; on a branch with two commits,
      `wt step squash --dry-run` renders it. `wt config alias dry-run <name>` renders each alias, with
      and without an argument (`-- <arg>`); only `wtlog` without an argument may fail, until group 5. A
      `wt switch --create gp4-tpl` and `wt remove gp4-tpl` in the scratch repository run `copy`,
      `save-base`, `install-deps` and `sync-claude` with no template error. Any other failure: stop
      and report in the thread.
- [x] 3.5 DATF: in a scratch repository, `wt -C <repo> switch --create gp4-datf --no-cd --format=json`
      prints one JSON object with `action` `created` and an existing `path`; the same without
      `--create` prints `existing`; `wt -C <repo> remove gp4-datf --no-delete-branch --foreground
      --format=json` exits 0 and keeps the branch.
- [x] 3.6 ghd-aoe: on an open pull request of dotfiles, `wt -C <dotfiles> switch pr:<N> -x pwd -- -P`
      prints the worktree's path as its last non-empty stdout line; remove that worktree afterwards.
- [x] 3.7 monolab: in a worktree created from `develop` after 2.2, on a scratch branch with two
      commits, `wt step squash` creates the squash commit and the pre-commit hook passes; remove the
      worktree and branch afterwards.
- [x] 3.8 If any step of groups 1 to 3 fails, stop: do not touch the work Mac, and report in the
      thread.

## 4. Work Mac

- [x] 4.1 `brew-upgrade-pinned gh` (bottle); verify as in 3.1.
- [x] 4.2 `brew-upgrade-pinned worktrunk` (bottle); verify as in 3.2, and that
      `wt config plugins claude hook --help` exits 0.
- [x] 4.3 Verify `brew list --versions gh worktrunk` matches the Intel Mac.

## 5. Dotfiles PR, after both hosts upgrade

Check each config change before the merge through a copy of the new config passed with
`WORKTRUNK_CONFIG_PATH`.

- [x] 5.1 Set the gh and worktrunk rows in `.chezmoitemplates/brew-versions` to the versions installed
      on the Intel Mac; `bun test` passes (file by file if the full run hangs, as in group 3).
- [x] 5.2 Rewrite `[pre-remove].sync-claude` as a multi-line script per design decision 3 (lock,
      `mktemp`, trap, re-check of the base file under the lock), using the experiments:writing-comments
      skill. In a scratch repository verify:
      - two worktrees from one base, each with a different new `permissions.allow` entry, removed
        together (`wt remove --foreground a & wt remove --foreground b & wait`) leave both entries
        in the base and no temp or lock file;
      - the same with no settings file in the base;
      - a pre-made lock file makes the hook warn, exit 0 and leave the base unchanged;
      - the seven scenarios of the existing requirement still hold.
- [x] 5.3 Change `wtlog` to `id={{ args[0] | default("") }}`; verify `wt wtlog` prints its usage line
      and exits 2, `wt wtlog nope:x:y` prints `hook log not found` and exits 1, and
      `wt wtlog user:post-start:install-deps` tails the log.
- [x] 5.4 Nx check (design decision 6): in monolab, with `.nx/cache/` and `.nx/workspace-data/`
      populated, run `wt step copy-ignored --dry-run --to <scratch worktree>` with the config minus
      the two entries; neither directory is listed. Then delete the two entries; verify
      `wt config show` no longer lists them. If either directory is listed, keep the entries, remove
      the copy-ignored block from `specs/worktrunk-config/spec.md` and re-run
      `openspec validate brew-update-2026-12-github-worktrees --strict`.
- [x] 5.5 Make `#:schema https://worktrunk.dev/schema/user-config.json` the first line of
      `dot_config/worktrunk/config.toml`; verify `wt config show` reports no warning.
- [x] 5.6 In `run_onchange_install-packages.sh.tmpl`, after the brew sync offer, run
      `wt config plugins opencode install --yes` when `wt` and `opencode` are on PATH, and skip
      with a message otherwise. Verify by running the step: `~/.config/opencode/plugins/worktrunk.ts`
      exists, a second run reports it up to date, and a run with `opencode` off PATH skips. The
      owner then starts an OpenCode session with a worktree and checks that `wt list` lists it.
- [x] 5.7 Update `docs/manual.html` per design decision 9 with the update-manual skill, and check
      `README.md` with update-readme. Verify every `wt` command section 5 names runs `--help` on
      0.83 and `rg -n 'wt (create|commit|cd)\b' docs/manual.html` finds nothing.
- [ ] 5.8 Open the PR and merge it after CI passes. On the Intel Mac run `chezmoi update`. On the
      work Mac pull the chezmoi source (`chezmoi git -- pull --ff-only`), then apply only the
      group's files with `chezmoi apply --no-tty <paths>` (the owner keeps three files locally
      modified there) and run the install script. On both hosts verify:
      - `head -1 ~/.config/worktrunk/config.toml` prints the schema line;
      - `~/.config/opencode/plugins/worktrunk.ts` exists;
      - `brew list --pinned` lists gh and worktrunk;
      - the install script prints no drift warning for them;
      - `chezmoi status` lists none of the group's files.

## 6. Records

- [x] 6.1 Run `openspec validate brew-update-2026-12-github-worktrees --strict`; it passes.

## Workflow follow-up

- Archive the change after the PR merges and both hosts show no drift.
- Close agentic-task-3x6d.11 and publish the Beads data.
