# Tasks

Run every brew command through `zsh -ic '…'` (rule R10), with `HOMEBREW_NO_AUTO_UPDATE=1` except in
1.1. On the work Mac, work in a tab you open and close in its Dotfiles Rex session (rule R5). Set
`DOTFILES_BREW_SYNC=no` on every `chezmoi update`; on the work Mac pull the source and apply only
this group's paths with `chezmoi apply --no-tty <paths>` (Beads memory work-mac-chezmoi-local-drift).
No other apply of the cycle runs at the same time (rule R6). "13 GiB free" means
`df -g /System/Volumes/Data` shows at least 13 available. "The uv targets" are
`~/.config/agent-of-empires/config.toml`, `~/.config/opencode/cli.json`, `~/.claude/settings.json`
and `~/.junie/mcp/mcp.json`. Steps marked "Owner:" need the owner; ask in the inbox thread
"Brew 2026-12 · Runtimes" and wait.

## 1. Before anything changes

- [x] 1.1 On both hosts run `brew update && brew outdated`; confirm brew offers uv 0.13.13 and mise
      2026.12.5. If either moved, review the new releases as in design.md, including what else
      could interest us, send anything breaking or worth adopting to the thread and wait.
- [x] 1.2 Confirm the work Mac is reachable through Rex (rule R4). Record on each host
      `which -a uv mise`, `echo $PATH` and the path of the dotfiles main checkout
      (`git rev-parse --git-common-dir` from a dotfiles worktree).
- [x] 1.3 Baseline on each host, saved in the scratchpad: `chezmoi cat <target> | shasum` for the
      uv targets, `chezmoi status`, `uv tool list`, `uv python list --only-installed`,
      `mise --version`, and `du -sh ~/.cache/uv`.

## 2. Intel Mac upgrades

- [x] 2.1 uv: `brew unpin uv && brew upgrade --dry-run uv` lists only uv; otherwise `brew pin uv`,
      stop and ask. With 13 GiB free, `brew-upgrade-pinned uv`. Verify `uv --version` prints
      0.13.13, `brew list --pinned` lists uv, and `uv tool list`, `cswap --version`,
      `claude-monitor --version` and `specify --help` run.
- [x] 2.2 Online, `chezmoi cat` each uv target; verify every hash matches the 1.3 baseline. Then
      `uv python upgrade` and verify `uv python list --only-installed` shows the new patches and
      `cswap --version` still runs. Then `uv cache prune`; record `du -sh ~/.cache/uv`.
- [x] 2.3 mise: `brew upgrade --dry-run mise` lists only mise; otherwise stop and ask. With 13 GiB
      free, `brew upgrade mise` (unpinned until the PR, decision 3). Verify `mise --version` prints
      2026.12.5 and, in this worktree, `mise x -- gitleaks version` and
      `mise x -- osv-scanner --version` print the pinned versions.
- [x] 2.4 Lock check (decision 8): clone dotfiles, DATF, monolab, agentic-task and knowledge from
      their default branches into the scratchpad. In each, with an empty `MISE_DATA_DIR` and
      `MISE_EXEC_AUTO_INSTALL=true MISE_AUTO_INSTALL=true`, run `mise x --` on every tool its
      `mise.toml` pins, then `git status --porcelain mise.lock`. Verify every output is empty. If one
      is not, stop before the work Mac: add `MISE_LOCKED=1` to the hooks of every repo whose lock
      changed, one PR each, verified by the same check, merged before step 3 (rule R3.2).
- [x] 2.5 `mise trust` in the dotfiles main checkout (decision 7). Verify in a scratch
      `git worktree add --detach` of dotfiles that `mise ls` lists gitleaks and osv-scanner with no
      "not trusted" error, then remove the scratch worktree.
- [x] 2.6 If any step of group 2 fails, stop: do not touch the work Mac, and report in the thread
      (rule R4).

## 3. Work Mac upgrades

- [x] 3.1 uv: `brew unpin uv && brew upgrade --dry-run uv` as its own step, reading "Would upgrade N
      dependents"; stop if it lists anything else. Then `brew-upgrade-pinned uv` (bottle). Verify as
      in 2.1 and 2.2 with prek in place of claude-monitor (`prek --version`), including
      `uv python upgrade`.
- [x] 3.2 mise: `brew install mise` (bottle), then `rm ~/.local/bin/mise` (decision 2). Verify
      `which -a mise` lists only `/opt/homebrew/bin/mise`, `mise --version` prints 2026.12.5, and
      `mise x -- gitleaks version` runs in a dotfiles worktree.
- [x] 3.3 Lock check for the work repos: run 2.4 in scratch clones of agent-plugins and smile from
      their default branches. Verify `git status --porcelain` is empty in both (smile has no
      `mise.lock`, so none may appear). If one is not, report in the thread and wait before any PR
      there.
- [x] 3.4 `mise trust` in the dotfiles main checkout, verified as in 2.5.
- [x] 3.5 Verify `brew list --versions uv mise` matches the Intel Mac.

## 4. The PR, from this branch

Use the experiments:writing-comments skill for every comment touched.

- [x] 4.1 `run_onchange_install-packages.sh.tmpl`: add `mise` to `BREW_PACKAGES` and to the three
      "CLI tools:" summary lines. `.chezmoitemplates/brew-versions`: a `mise` row and the `uv` row,
      set to the versions installed on the Intel Mac. Update the package list in
      `tests/install-script.test.ts` and cover the `brew-version-pins` delta (one `mise` row in
      alphabetical position, pinned when found installed). Verify `bun test` passes.
- [x] 4.2 CI: set `version:` to the `mise` row in `.github/workflows/ci.yml`,
      `.github/workflows/pullfrog.yml`, `.github/workflows/workflow-audit.yml` (added by #312) and
      `.github/actions/osv-scan/action.yml`, move
      `jdx/mise-action` to `138657d3802327733c2c415677eb495ff96a46ca # v5.6.0`, and add a
      `mise lock --check` step to the `main` job right after its mise install. Verify locally with
      `mise lock --check` that it passes on this branch, and that in a scratch copy it fails after
      deleting one `macos-arm64` entry from `mise.lock` and after bumping the gitleaks pin in
      `mise.toml` alone, without network access.
- [x] 4.3 `mise lock --upgrade`; set `min_version = "2026.11.15"` in `mise.toml`. Verify
      `head -3 mise.lock` shows `lockfile_version = 5`, each tool keeps its three platform entries,
      and every checksum is unchanged (`git diff mise.lock`).
- [x] 4.4 A new test for the `cve-gate` deltas: every `jdx/mise-action` step under `.github/` uses
      the `mise` row's version without its `_N` revision suffix; the `main` job runs `mise lock --check` after the mise install;
      `min_version` is 2026.11.15 or newer when `mise.lock` is format 5. Verify it fails against
      main's files and passes on this branch.
- [x] 4.5 `README.md` (line 293: mise 2026.11.15 or newer, and the install script now installs and
      freezes it, so drop "which you install by hand (the install script does not)") and
      `docs/manual.html`, with the update-readme and update-manual skills. Verify
      `rg -n '2026\.10\.0|install script does not' README.md docs/manual.html` finds nothing.
- [x] 4.6 `bun test` and `openspec validate brew-update-2026-12-runtimes --strict` pass. Open the PR;
      verify its CI is green, which proves 2026.12.5 reads the format 5 lock and the lock check
      passes. Merge it.

## 5. After the PR merges

- [x] 5.1 Intel: `chezmoi update`; work Mac: the pull plus a path-limited `chezmoi apply --no-tty` of
      the install script. Verify `brew list --pinned` lists uv and mise on both hosts, no drift
      warning names either, and a commit in a fresh dotfiles worktree runs the pre-commit hook.
      Applied: the work Mac ran the install script outside chezmoi (Beads memory
      dotfiles-install-script-unattended-run) and applied only `~/.local/bin/brew-sync-frozen`, so
      `chezmoi status` lists the script as pending.
- [x] 5.2 agentic-task `README.md:217-220`: say that a command typed at a terminal records trust
      from mise 2026.11.15, and that scripts and agents still need `mise trust` for read-only
      commands (decision 12). Owner: approve the commit and push there.

## Workflow follow-up

- Archive the change in its own PR, as the earlier groups did, and close agentic-task-3x6d.23.
- agentic-task-qaz8 and agentic-task-wkzv become ready once agentic-task-3x6d.23 closes.
