# Tasks

Run every brew command through `zsh -ic '…'` (rule R10), with `HOMEBREW_NO_AUTO_UPDATE=1` except in
1.1. On the work Mac, work in a tab you open and close in its Dotfiles Rex session (rule R5). Set
`DOTFILES_BREW_SYNC=no` on every `chezmoi update`. No other apply of the cycle runs at the same time
(rule R6). "13 GiB free" means `df -g /System/Volumes/Data` shows at least 13 available. Never run
`tmux kill-server` or any other `tmux kill-*`: the owner does, from outside tmux. On a host, from
its first upgrade until the dotfiles PR merges, do not apply `~/.config/agent-of-empires/config.toml`
or `~/.claude/settings.json` with chezmoi (design decision 14). Steps marked "Owner:" need the
owner; ask in the inbox thread "Brew 2026-12 · Agent sessions" and wait.

## 1. Before anything changes

- [x] 1.1 On both hosts run `brew update && brew outdated`; confirm brew offers aoe 1.26.0, tmux
      3.8, terminal-notifier 3.1.0, libevent 2.1.13_1, utf8proc 2.12.0 and jemalloc 5.4.0. If any
      moved (aoe 1.27.0 exists upstream), review the new releases as in design.md, including what
      else could interest us, send anything breaking or worth adopting to the thread and wait.
- [x] 1.2 Confirm the work Mac is reachable through Rex; if not, stop and ask in the thread (rule R4).
- [x] 1.3 Owner, work Mac, any time: enable terminal-notifier in System Settings > Notifications.
      Verify through Rex that `terminal-notifier -diagnose` exits 0.
- [x] 1.4 On both hosts record `aoe profile default` and the profile DATF is configured with
      (`sessions.profile`); confirm that profile exists in `aoe profile list`. aoe 1.26 no longer
      creates a profile from `-p`.
- [x] 1.5 On the Intel Mac check the disk: each of the seven builds needs 13 GiB free and 11 are
      free today. If there are fewer than 13, stop and ask in the thread what to free.

## 2. Intel Mac

- [x] 2.1 Owner: open the window. Finish or park every agent session on this Mac, quit the AoE TUI,
      and confirm in the thread. The apply runs from a terminal outside tmux and outside AoE.
- [x] 2.2 Verify nothing of aoe runs: `pgrep -fl 'aoe( |$)'` prints nothing (`aoe serve --stop` if a
      daemon is listed). Archive the data: `tar czf ~/aoe-pre-1.26-$(date +%F).tgz -C ~/.config
      agent-of-empires`; verify `tar tzf` lists `agent-of-empires/config.toml` and the
      `profiles/` directory. Record `cat ~/.config/agent-of-empires/.schema_version` (23).
- [x] 2.3 tmux. `brew unpin tmux && brew upgrade --dry-run tmux`: it may list only tmux, jemalloc,
      libevent and utf8proc; anything else: `brew pin tmux`, stop and ask. With 13 GiB free before
      each build, `brew-upgrade-pinned tmux`. Verify `tmux -V` prints 3.8, `brew list --pinned`
      lists tmux, and `brew list --versions libevent utf8proc jemalloc` shows 2.1.13_1, 2.12.0 and
      5.4.0.
- [x] 2.4 terminal-notifier. Owner: `sudo xcode-select -s /Applications/Xcode.app`. With 13 GiB
      free, `brew-upgrade-pinned terminal-notifier`. Owner:
      `sudo xcode-select -s /Library/Developer/CommandLineTools`; verify `xcode-select -p`. If the
      build fails, 2.0.0 stays linked: report in the thread and go on with 2.5.
- [x] 2.5 aoe. `brew unpin aoe && brew upgrade --dry-run aoe`: it may list aoe, node and node's
      dependencies; if it lists rust, `brew pin aoe`, stop and ask (design decision 3). Record the
      list of formulae it would install. With 13 GiB free before each build,
      `brew-upgrade-pinned aoe`. Verify `aoe --version` prints 1.26.0 and `brew list --pinned` lists
      aoe.
- [x] 2.6 Remove the build-only formulae: `brew uninstall node`, then `brew autoremove --dry-run`;
      remove only formulae that 2.5 recorded as newly installed, and leave llvm, rust, go, cmake and
      the other toolchains of rule R1.
- [x] 2.7 First run, by hand: `aoe list --json`. It migrates; it may take a minute. Verify it exits
      0, `.schema_version` holds 63, and `aoe list --json` lists the sessions the archive's
      `sessions.json` files hold. Expect an "Unrecognized keys" warning only if
      `trash_retention_days` came back; `grep trash_retention ~/.config/agent-of-empires/config.toml`
      shows `trash_retention_minutes = 14400`. If the migration fails, stop: do not run the 1.14
      binary, and report in the thread.
- [x] 2.8 Owner: run `tmux kill-server` from a terminal outside tmux, then open AoE. Verify from a
      new session that `tmux display -p '#{version}'` prints 3.8.
- [x] 2.9 Owner: grant the notification permission. Run
      `open -n "$(brew --prefix terminal-notifier)/terminal-notifier.app" --args -message test` once
      and allow notifications. Verify `terminal-notifier -diagnose` exits 0.
- [x] 2.10 Owner, by ear and eye, with the three hook commands of design decision 11 typed by hand
      (`AOE_SESSION_TITLE` and `AOE_SESSION_ID` set): - `-sound Glass` and `-sound Basso` are audible and different; if either is silent, report it
      in the thread (design decision 9); - a second post with the same `-group` replaces the first, and a different group does not
      (agentic-task-4wv item 1); - a click with another application in front brings Ghostty forward.
- [x] 2.11 tmux 3.8 rendering, owner looking: with `tmux set -g window-status-current-style
      nounderscore` set by hand, the current window has no underline; the right status shows
      application and session (agentic-task-4wv item 2); `prefix :` paints the full bar; the
      gh-dash popup (`Z`) and split (CI checks) open; menus, copy-mode matches and unused window
      area look acceptable. Report any regression in the thread before going on.
- [x] 2.12 Catppuccin v2.3.2 (design decision 8): in a copy of the plugin checked out at v2.3.2 and
      a copy of `dot_tmux.conf` without the two `fill` appends, loaded on a second tmux server
      (`tmux -L gp5 -f <copy>`), `prefix :` and a `display-message` paint the full bar as today. If
      not, keep v2.3.0 and the appends, delete `specs/tmux-catppuccin/` from the change and re-run
      `openspec validate brew-update-2026-12-agent-sessions --strict`.
- [x] 2.13 AoE with a real session. Create a Claude Code session from the TUI and verify: - it is a terminal-view session in tmux, and live send delivers a prompt (the pipe-pane path
      of tmux 3.8) as does `aoe send`; - the mouse selects a pane and the wheel scrolls it; - with the TUI closed, a session that reaches waiting still produces a notification; - `~/.claude/settings.json` now holds AoE's 1.26 hook groups; save them to
      `tests/fixtures/aoe-hooks-1.26.json` (only the `hooks` object, AoE groups only) for the tests
      of 4.4; - the session's status follows running, waiting and idle.
- [x] 2.14 ghd-aoe and DATF contract (design decision 13), in a scratch profile or scratch
      repository where possible: - `aoe add` prints an `ID:` line; the same title and path again exits 1 with
      "Session already exists"; - `aoe list --json` rows carry `state`; an empty profile prints `[]`; - `aoe session show <id> --json`, `aoe group list --json`, `aoe ps --json`,
      `aoe session capture <id>`, `aoe session start <id>` and `aoe remove <id> --purge` behave as
      `dot_local/lib/ghd-aoe.ts` and DATF's `sessions/aoe.ts` read them; `Session not found` is the
      error for an unknown id; - `ghd-aoe` on an open dotfiles pull request creates the session, a second run reuses it, and
      a run after the session is trashed revives or replaces it without an error; - `bun test tests/ghd-aoe.test.ts` passes, and DATF's session tests pass in its repository.
      If DATF or ghd-aoe needs a code change, it merges before the work Mac upgrades (rule R3.2).
- [x] 2.15 Owner: pick the two sounds. `afplay ~/.config/agent-of-empires/sounds/<name>.wav` for the
      ten installed files; record the file for waiting and the file for error in the thread.
- [x] 2.16 If any step of group 2 fails, stop: do not touch the work Mac, and report in the thread.

## 3. Work Mac

- [x] 3.1 Owner: open the window on the work Mac as in 2.1 and confirm in the thread.
- [x] 3.2 Through Rex: no aoe process runs; archive the data as in 2.2; record `.schema_version`
      (28).
      List the trash with dates (`aoe session list-trash`): 1.26 purges every session older than the
      retention at its first start, AoE-managed worktrees included; the owner restores what to keep.
- [x] 3.3 `brew upgrade --dry-run tmux` after `brew unpin tmux`, as its own step: read "Would
      upgrade N dependents" and stop if it lists anything outside this group. Then
      `brew-upgrade-pinned tmux` (bottles) and verify as in 2.3.
- [x] 3.4 The same dry-run for aoe, then `brew-upgrade-pinned aoe`; verify as in 2.5. If node was
      pulled in only for this, leave it: the work Mac already has node 26.14.0.
- [x] 3.5 First run by hand as in 2.7; `.schema_version` holds 63.
- [ ] 3.6 Owner: `tmux kill-server` from outside tmux on the work Mac, then open AoE; verify 3.8 as
      in 2.8, the rendering as in 2.11, and one real session as in 2.13 (without saving the hooks).
- [x] 3.7 Verify `brew list --versions aoe tmux terminal-notifier libevent utf8proc` matches the
      Intel Mac and `terminal-notifier -diagnose` exits 0.

## 4. Dotfiles PR, after both hosts upgrade

Use the experiments:writing-comments skill for every comment touched.

- [x] 4.1 Set the aoe, tmux and terminal-notifier rows in `.chezmoitemplates/brew-versions` to the
      versions installed on the Intel Mac.
- [x] 4.2 `modify_private_config.toml`, MANAGED: - remove `theme.color_mode`, `session.agent_status_hooks`, `session.confirm_delete` and
      `tmux.mouse`; - replace `session.trash_retention_days` with `("session", "trash_retention_minutes"), 14400`; - add `telemetry.enabled = False`, `session.auto_stop_idle_secs = 14400`; - add `sound.on_waiting` and `sound.on_error` with the files of 2.15, and
      `sound.server_start_enabled`, `server_running_enabled`, `server_idle_enabled` as `False`; - add `-activate com.mitchellh.ghostty` to the three hook commands; - correct the header comment and the `-group` comment, which name 2.0.0.
      Verify by piping each host's live config through the script: the diff shows only these keys,
      a second pass is byte-identical, an empty input renders none of the four removed keys, and
      `aoe list --json` prints no "Unrecognized keys" warning afterwards.
- [x] 4.3 Theme: add `favorite = "#f9e2af"`. Verify against `aoe theme export tokyo-night-storm` on
      1.26.0 that no role is missing and no key is extra.
- [x] 4.4 `dot_claude/modify_settings.json.tmpl`: remove the AoE groups from MANAGED `hooks`, stop
      treating `hooks.<Event>` as managed arrays, and remove the AoE trailer helpers if nothing
      uses them; keep the `hooks.PreCompact` deletion. Rewrite `tests/claude-settings-hooks.test.ts`
      for the scenarios of "Live hook groups pass through the merge" and "AoE owns its Claude Code
      hooks", using `tests/fixtures/aoe-hooks-1.26.json` as the live AoE groups. Verify on each host that
      the merge of the live `settings.json` leaves `hooks` byte-identical.
- [x] 4.5 `dot_tmux.conf`: remove `set -g mouse on` and its comment; add
      `set -g window-status-current-style nounderscore` with a comment naming tmux 3.8 and
      catppuccin/tmux#608. If 2.12 passed, remove the two `fill` appends from the `run -b` chain and
      correct the comment above it.
- [x] 4.6 If 2.12 passed: in `run_onchange_install-packages.sh.tmpl` pin the plugin to v2.3.2 and
      make an existing checkout move to the pinned tag (`git fetch --depth 1 origin tag v2.3.2`,
      then checkout), with a warning on failure. Verify the four scenarios of "tmux plugin installed
      by install script" in scratch directories.
- [x] 4.7 Add a `run_onchange_after_` script, keyed on the terminal-notifier row of `BREW_VERSIONS`, that implements "chezmoi apply warns when notifications are not
      authorized": macOS only, skipped when `terminal-notifier` is absent or below 3.0.0, exit 3
      warns with System Settings > Notifications, other failures warn with the status, always exit 0. Add it to `.oxfmtignore` if oxfmt would touch it. Verify with stub `terminal-notifier`
      executables on PATH that exit 0, 3 and 4 and that print version 2.0.0.
- [x] 4.8 Update `tests/install-script.test.ts` and any test that asserts the removed keys or the
      v2.3.0 pin; `bun test` passes (file by file if the full run hangs, as in group 3).
- [x] 4.9 Update `docs/manual.html` with the update-manual skill and check `README.md` with
      update-readme: the daemon and `aoe daemon status`, notifications with the TUI closed and the
      permission they need, idle sessions stopping after 4 hours, the list features worth knowing
      (group by status, favourites, hide stopped, restore from trash), tmux 3.8's Ctrl+drag floating
      pane and `prefix Tab` switcher, and the per-host upgrade window for aoe and tmux.
- [ ] 4.10 Open the PR and merge it after CI passes. On the Intel Mac run `chezmoi update`. On the
      work Mac pull the chezmoi source (`chezmoi git -- pull --ff-only`), apply only the group's
      files with `chezmoi apply --no-tty <paths>` (`~/.claude/settings.json` included; the owner
      keeps three other files locally modified there) and run the install script. On both hosts
      verify: - `aoe settings explain session.trash_retention_minutes` resolves 14400 as a user value; - the live config holds `enabled = false` under `[telemetry]` and
      `auto_stop_idle_secs = 14400`; - `tmux show -gv mouse` prints `on` and `tmux show -gv window-status-current-style` prints
      `nounderscore` after `tmux source-file ~/.tmux.conf`; - the plugin checkout is at the pinned tag; - `chezmoi apply` prints no notification warning, and `chezmoi diff` shows nothing for
      `~/.claude/settings.json` after AoE launches a session; - `brew list --pinned` lists aoe, tmux and terminal-notifier, and the install script prints no
      drift warning for them; - `chezmoi status` lists none of the group's files.
- [ ] 4.11 Owner: with the TUI open, a session that reaches waiting plays the waiting sound, one
      that errors plays the other, and start, running and idle are silent.

## 5. Records

- [ ] 5.1 In agentic-task-4wv record the results of items 1 and 2 (2.10, 2.11).
- [ ] 5.2 Run `openspec validate brew-update-2026-12-agent-sessions --strict`; it passes.
- [ ] 5.3 Delete `~/aoe-pre-1.26-*.tgz` on both hosts when the change is archived.

## Workflow follow-up

- Archive the change after the PR merges and both hosts show no drift.
- Close agentic-task-3x6d.13 and publish the Beads data.
- The six tasks of design decision 15 wait for a grill each.
