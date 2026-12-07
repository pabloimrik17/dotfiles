# Design

## Context

See proposal.md for motivation. State measured on 2026-12-06, nothing upgraded:

|                   | Intel personal Mac (reference host) | Work Mac (arm64)               | Candidate               |
| ----------------- | ----------------------------------- | ------------------------------ | ----------------------- |
| aoe               | 1.14.0, pinned, data schema 23      | 1.16.0, pinned, data schema 28 | 1.26.0 (data schema 63) |
| tmux              | 3.7b, pinned                        | 3.7c, pinned                   | 3.8                     |
| terminal-notifier | 2.0.0, pinned                       | 3.1.0, pinned                  | 3.1.0                   |
| libevent          | 2.1.13                              | 2.1.13_1                       | 2.1.13_1                |
| utf8proc          | 2.11.3                              | 2.11.3                         | 2.12.0                  |
| jemalloc          | not installed                       | 5.3.1                          | 5.4.0                   |

- Brew still offers aoe 1.26.0. Upstream published v1.27.0 on 2026-12-05; it is not reviewed here
  (rule R3.1 covers it if the formula moves before the apply).
- On the Intel Mac none of the six has an x86_64 bottle: tmux, libevent, utf8proc, jemalloc,
  terminal-notifier and aoe all build from source. aoe's build needs `node` (26.14.0, not installed,
  no bottle) and `rust` (1.99.1 installed; brew offers 1.100.1). The terminal-notifier formula runs
  `xcodebuild`, and `xcode-select -p` points at the Command Line Tools; Xcode 26.3 is installed.
  `/System/Volumes/Data` has 11 GiB free, below the 13 GiB floor.
- Work Mac, read through Rex: `terminal-notifier -diagnose` exits 3 with `authorization denied`. The
  three AoE status hooks have been silent there since 3.1.0 arrived, and nothing reported it, because
  AoE sends the hook's stderr to `/dev/null`.
- Brew refuses to upgrade aoe while tmux is pinned below its newest version, so tmux goes first.
- The reports behind the dossier are in `evidence/`. No 3.8, 3.1.0 or 1.26.0 binary was run on the
  Intel Mac; every claim about them comes from source at the tag. Checks that need the binary run in
  the apply.

## Goals / Non-Goals

Goals:

- Both Macs on aoe 1.26.0, tmux 3.8 and terminal-notifier 3.1.0, pinned, with no drift warning.
- AoE notifications arrive on both Macs, and a lost permission is noticed.
- No consumer breaks: ghd-aoe, DATF, the Claude Code hooks, the AoE config merge.

Non-Goals:

- rust stays as it is (rule R1), unless aoe's build needs a newer one.
- AoE's structured (ACP) view, sandbox, web dashboard, `/mcp` server and plugins.

## Decisions

Answers from the Inbox thread "Brew 2026-12 · Agent sessions", 2026-12-06.

1. **One window per host, opened by the owner.** aoe 1.26 refuses to migrate while an old daemon,
   TUI or `aoe serve` runs, and tmux 3.8 takes effect only when the server restarts. The owner
   closes AoE; the apply runs from a terminal that is not inside tmux or an AoE session of that
   host; the owner runs `tmux kill-server` from outside tmux. No agent runs it (rule R5).
2. **Archive before migrating.** `tar czf ~/aoe-pre-1.26-<date>.tgz -C ~/.config agent-of-empires`
   on each host (23 MB on the Intel Mac). Deleted when the change is archived. On the Intel Mac the
   1.14 binary has no schema check, so after the migration nothing must run 1.14 again.
3. **node is built for aoe on the Intel Mac and uninstalled afterwards.** Every later aoe upgrade
   there rebuilds it. rust 1.99.1 satisfies aoe's `rust-version` 1.95; if the dry-run lists rust,
   pin aoe again, stop and ask in the thread.
4. **`xcode-select` points at Xcode only for the terminal-notifier build.** The owner runs
   `sudo xcode-select -s /Applications/Xcode.app` before and
   `sudo xcode-select -s /Library/Developer/CommandLineTools` after.
5. **`chezmoi apply` warns when notifications are not authorized.** A `run_onchange_after_` script runs
   `terminal-notifier -diagnose` on macOS when the installed version has it, on a new machine and
   whenever the terminal-notifier row of `BREW_VERSIONS` changes (owner decision after review: an
   always-run script kept `chezmoi status` and `chezmoi diff` from ever coming back clean; a
   permission revoked by hand waits for the next pin or `terminal-notifier -diagnose`). Exit 3 prints a warning
   that names System Settings > Notifications; any other failure prints one line; the apply never
   fails for it. With no GUI session the check takes terminal-notifier's 10 s timeout. The hooks
   themselves stay as they are: no `osascript` fallback.
6. **AoE owns its Claude Code hooks.** The settings template drops the nine AoE hook groups (ten commands), and the
   merge stops treating `hooks.<Event>` arrays as managed: live groups, AoE's included, pass
   through. A new machine gets them the first time AoE launches a session. The merge still deletes
   `hooks.PreCompact`.
7. **Managed rows equal to the 1.26 default are removed** (owner rule: we do not maintain default
   values): `theme.color_mode`, `session.agent_status_hooks`, `session.confirm_delete`,
   `tmux.mouse`. A value changed in AoE's settings screen is then no longer reverted by
   `chezmoi apply`. `sound.enabled` and `status_hooks.enabled` stay: their default is `false`.
   `telemetry.enabled = false` is managed although it is the default, because the live files hold
   `true`. The same rule removes `set -g mouse on` from `dot_tmux.conf`.
8. **Catppuccin tmux moves to v2.3.2 and the `fill` append goes**, if on 3.8 the command prompt and
   messages paint the full bar as before. If not, the pin and the append stay and the
   `tmux-catppuccin` delta is dropped. The install script moves an existing checkout to the pinned
   tag; today it skips a directory that exists.
9. **Sounds.** `[sound]` gets `on_waiting` and `on_error` with file names the owner picks by ear
   in the apply (with the `.wav` extension: the code joins the value to the directory as written),
   and `server_start_enabled`, `server_running_enabled` and `server_idle_enabled` set to `false`.
   AoE plays them only with the TUI open. The notification keeps `-sound Glass` and `-sound Basso`
   for when it is closed; if 3.1.0 turns out silent on a host, report it in the thread.
10. **Idle sessions stop after 4 hours**: `session.auto_stop_idle_secs = 14400`. Only sessions in
    Idle with no tmux client attached; the stop kills the tmux session (scrollback, unsent input and
    background processes go) and the conversation resumes on restart.
11. **A click on an AoE notification focuses Ghostty**: `-activate com.mitchellh.ghostty` on the
    three hooks.
12. **`favorite` is Mocha yellow**, `#f9e2af`.
13. **DATF changes no code; ghd-aoe gets one fix.** The first `aoe` after the upgrade is run by hand: it
    migrates in-process and can outlast ghd-aoe's 30 s limit. The apply then checks, on the Intel
    Mac and before the work Mac: `aoe add` and its `ID:` line, a duplicate `add` (exit 1),
    `list --json` with `state`, `session show --json`, `group list --json`, `ps --json`,
    `session capture`, `session start`, `remove --purge`, ghd-aoe on a real pull request including
    a trashed session (`reviveSession` runs for the first time), DATF's profile, and live send on
    tmux 3.8. The check found that `session restore` and `unarchive` write storage directly while
    `list` and `session show` read the daemon, which reports the old state for about 0.25 s, so
    `reviveSession` failed on a trashed session. ghd-aoe now re-reads with `session show` every
    250 ms, up to 5 s (agentic-task-3x6d.13.1), merged before the work Mac (rule R3.2).
14. **Between the upgrade and the merge**, `chezmoi apply` on an upgraded host would re-add
    `trash_retention_days` and reimpose the 1.14 hooks. Do not apply
    `~/.config/agent-of-empires/config.toml` or `~/.claude/settings.json` on an upgraded host until
    the PR merges.
15. **To evaluate later (Beads, each needs a grill).**
    - agentic-task-xnf9: a reminder for a session still waiting after 10 minutes. macOS scheduling
      would fire after the owner answered; it needs a script that asks aoe first.
    - agentic-task-t4tv: `remain-on-exit failed-key` for `wsh`.
    - agentic-task-3hnl: a modal pane for the gh-dash tuicr review.
    - agentic-task-4j95: `aoe session wait` in DATF.
    - agentic-task-1ztl: AoE's structured view with its account failover.
    - agentic-task-hkfq: AoE's `/mcp` server.
16. **Not adopted.**
    - Daemon as a login service: aoe ships no installer; a LaunchAgent of ours would need a full
      PATH and a `launchctl kickstart` on every upgrade. 1.26 starts the daemon by itself.
    - `startup_recovery_wake`: panes are recreated with `claude --resume` without it; the wake
      types a prompt into every recovered session with nobody watching.
    - `pre_trust_agent_folders`: a repo's `.claude/settings.json` hooks would run unprompted, on
      pull requests of other people too, and aoe rewrites `~/.claude.json` without the lock Claude
      Code and claude-swap use.
    - Plugins: kanban renders only in the web dashboard; github and linear need the network and
      build unsandboxed.
    - `-action` and `-reply`: the hook would wait past AoE's 30 s limit, and concurrent waiters
      cross answers.
    - AoE account failover inside this change: structured view only, a fixed ordered list;
      claude-swap owns rotation.

## Changelog dossier

Classes: adopt, simplify, remove a workaround, breaking, nothing to do.

### aoe 1.14.0 → 1.26.0

Read: GitHub releases v1.14.1 to v1.26.0 (21; 1.22.2 ships inside 1.22.3), and the source at
v1.14.0 and v1.26.0 for every config key, migration, CLI shape and hook string a consumer touches.
The release notes are PR titles; entries scoped web, plugin, sandbox, containers and the non-Claude
agents (pi, omp, hermes, opencode, codex, vibe, prime) were read and affect nothing we run.

| Finding                                                                                                                                                                                                                                                                                                                                         | Version      | Class                                                                                                              | Lands          |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ | ------------------------------------------------------------------------------------------------------------------ | -------------- |
| Data schema 23/28 → 63, one way. 1.16+ refuses a newer schema; 1.14 has no check and would run on migrated data. No backup of the app dir is taken                                                                                                                                                                                              | 1.16–1.26    | breaking: back up `~/.config/agent-of-empires` before the upgrade                                                  | host config    |
| Migration is refused while an old daemon or `aoe serve` runs; scripts get exit 1, a terminal gets a restart prompt                                                                                                                                                                                                                              | 1.21, 1.22   | breaking: the upgrade needs AoE fully stopped on the host                                                          | host config    |
| `session.trash_retention_days` → `session.trash_retention_minutes` (v034 converts 10 → 14400 and deletes the old key)                                                                                                                                                                                                                           | 1.18         | breaking: our MANAGED row would re-add an unknown key on every apply                                               | dotfiles       |
| Unknown config keys print a warning on every CLI command and a dialog at TUI start, and are dropped on the next save                                                                                                                                                                                                                            | 1.15         | nothing to do once the row above is fixed                                                                          | dotfiles       |
| Migrations v026, v034, v061 rewrite the live `config.toml` through `toml::Table`: `acp.default_agent` → `claude-code`, retention, `sandbox.default_image` removed; formatting is lost once                                                                                                                                                      | 1.15–1.26    | nothing to do: none is a managed key except retention; the merge re-applies the rest                               | host config    |
| The 10 Claude Code hook commands change: status hooks read stdin and check the session id; the identity hook runs `"$AOE_HOOK_BIN" __extract-session-id --field session-id --agent claude`. 1.26 rewrites entries ending in `# aoe-hooks` on session launch; `chezmoi apply` would revert them                                                  | 1.16–1.26    | breaking: `dot_claude/modify_settings.json.tmpl` hardcodes the 1.14 strings                                        | dotfiles       |
| The TUI and `list`, `session show`, `group list`, `add`, `remove` need a daemon; the CLI starts one detached (`Started aoe daemon (pid N)` on stderr). Opt-out is only `AOE_NO_AUTOSTART=1`                                                                                                                                                     | 1.22         | nothing to do in callers; a daemon now stays running on each host                                                  | host config    |
| First command after the upgrade migrates in-process and can wait 60 s on the daemon lock; ghd-aoe kills at 30 s                                                                                                                                                                                                                                 | 1.22         | breaking once: run `aoe` by hand after the upgrade, before any script                                              | host config    |
| `status_hooks` run from the daemon: with no TUI open, and for structured sessions too. Same nine `AOE_*` variables; stdio to `/dev/null`; 30 s timeout                                                                                                                                                                                          | 1.22         | nothing to do: notifications no longer need the TUI open                                                           | dotfiles       |
| Duplicate `aoe add` (same title and path) exits 1; 1.14 exited 0 with no `ID:` line                                                                                                                                                                                                                                                             | 1.14.1       | nothing to do: ghd-aoe looks up by title and path first; DATF titles are unique per attempt. The apply checks both | dotfiles, DATF |
| `aoe add -p <unknown>` fails instead of creating the profile                                                                                                                                                                                                                                                                                    | 1.16         | nothing to do: the apply checks DATF's configured profile exists on both hosts                                     | DATF           |
| `list --json` gains `state` (`live`, `archived`, `trashed`); an empty profile prints `[]` instead of text                                                                                                                                                                                                                                       | 1.15         | nothing to do, but ghd-aoe's `reviveSession` (dead code on 1.14) starts running: the apply tests it                | dotfiles       |
| Every flag and field ghd-aoe and DATF use is unchanged: the `ID:` line, `Default profile:`, `status`, `agent_session_id`, `ps --json` `session`, group `path`, `Session not found`                                                                                                                                                              | —            | nothing to do                                                                                                      | dotfiles, DATF |
| `restore` and `unarchive` write storage directly; the next daemon read (`list`, `session show`) still reports the old state for about 0.25 s (measured in the apply) | 1.22–1.26 | fix: ghd-aoe waits for the state to settle (decision 13) | dotfiles |
| `aoe add` still creates terminal (tmux) sessions by default; `acp.structured_view` defaults to `auto`                                                                                                                                                                                                                                           | 1.22.1       | nothing to do                                                                                                      | —              |
| New theme role `favorite` (falls back to `accent`); no role is required; our file has no unknown key. Closes the August debt: 28 roles, all mapped but this one                                                                                                                                                                                 | 1.19         | adopt: add the role                                                                                                | dotfiles       |
| `session.confirm_delete` defaults to true; `theme.color_mode`, `session.agent_status_hooks` and `tmux.mouse` also equal their defaults                                                                                                                                                                                                          | 1.15         | simplify: the managed rows go (decision 7)                                                                         | dotfiles       |
| `[sound]` with no `on_*` plays a random clip on every transition, TUI only; per-event switches and files                                                                                                                                                                                                                                        | 1.22         | adopt: fixed sounds for waiting and error (decision 9)                                                             | dotfiles       |
| `session.auto_stop_idle_secs` stops Idle sessions with no client attached                                                                                                                                                                                                                                                                       | —            | adopt: 4 hours (decision 10)                                                                                       | dotfiles       |
| `aoe daemon` verbs, `startup_recovery_wake`, `pre_trust_agent_folders`, plugins (github, cron, kanban, linear)                                                                                                                                                                                                                                  | 1.15–1.26    | not adopted (decision 16)                                                                                          | —              |
| Arrives with the upgrade: group by status or by repository owner, custom row order, favourites, hide stopped sessions, restore from trash, last prompt in the terminal footer, links in the preview, one pane at a time on narrow terminals, restart offer when the agent binary changed, panes recreated with `claude --resume` after a reboot | 1.14.1–1.26  | nothing to do; the manual mentions the ones worth knowing                                                          | dotfiles       |
| Telemetry stays opt-in, but the live file has `enabled = true` and 1.26 reports more under it (accessory feature usage)                                                                                                                                                                                                                         | 1.26         | adopt: managed `false` (decision 7)                                                                                | dotfiles       |
| aoe gates on tmux ≥ 3.4; with tmux ≥ 3.8 it sends keystrokes over the pipe-pane channel instead of `send-keys`, a path v1.26.0's CI did not cover                                                                                                                                                                                               | 1.16–1.26    | breaking risk: the apply tests live send and `aoe send` on 3.8                                                     | tool           |
| Claude account failover on rate limit, `acp switch-account`, `restart --tool`                                                                                                                                                                                                                                                                   | 1.22.3, 1.24 | not adopted: opt-in, structured view, and it selects accounts by config dir; claude-swap owns rotation             | —              |
| `aoe session wait` blocks until a session's status changes (exit 0 / 124 / 1)                                                                                                                                                                                                                                                                   | 1.22         | to evaluate later (decision 15)                                                                                    | DATF           |
| `--skip-on-create`, `--generated-name`, `--effort`, `--hook-env`, `initial_prompt`, `aoe ps --watch`, `/mcp` server                                                                                                                                                                                                                             | 1.20–1.26    | nothing to do: each needs structured view, sandbox or worktree mode, or a TCP listener                             | —              |
| `session.pre_trust_agent_folders` (default false; writes `~/.claude.json`), `startup_recovery_wake` (default false)                                                                                                                                                                                                                             | 1.15, 1.22   | nothing to do: defaults keep today's behaviour                                                                     | —              |
| Status detection fixes for Claude: folder-trust prompt reads as waiting, armed monitors and background tasks read as running, stale idle, sessions stuck in Running                                                                                                                                                                             | 1.15–1.24    | nothing to do; the upgrade brings them                                                                             | tool           |
| `aoe acp ps` removed (`aoe ps --acp`); session colour labels and repo group aliases removed                                                                                                                                                                                                                                                     | 1.14.1, 1.26 | nothing to do: unused                                                                                              | —              |

### tmux 3.7b → 3.8

Read: `CHANGES` at tag 3.8 for 3.7b → 3.7c → 3.8, the source at both tags, the formula history, and
catppuccin/tmux releases v2.3.1 and v2.3.2 and issue #608.

| Finding                                                                                                                                                                                           | Version | Class                                                                                                   | Lands       |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- | ------------------------------------------------------------------------------------------------------- | ----------- |
| A running server keeps its version. Protocol version is 8 at both tags, so a 3.8 client drives a 3.7b server, but 3.8 only takes effect after the server restarts, which ends every session in it | 3.8     | breaking for the apply: the owner restarts the server from outside tmux                                 | host config |
| `window-status-current-style` defaults to `underscore`; catppuccin v2.3.0 to v2.3.2 never set it (catppuccin/tmux#608, open)                                                                      | 3.8     | breaking: add `set -g window-status-current-style nounderscore`                                         | dotfiles    |
| Built-in themes: `theme` defaults to `detect`; new defaults for menus, `fill-character`, copy-mode matches and `display-panes-colour` that catppuccin does not set                                | 3.8     | nothing to do unless the apply sees a regression                                                        | dotfiles    |
| Prompts still only clear with a `fill` style; catppuccin v2.3.1 adds it natively                                                                                                                  | 3.8     | remove a workaround (decision 8)                                                                        | dotfiles    |
| `mouse` defaults to on                                                                                                                                                                            | 3.8     | simplify: `set -g mouse on` goes (decision 7)                                                           | dotfiles    |
| With the mouse on, Ctrl+drag creates a floating pane and Alt+drag moves one; Ctrl+click swap is gone                                                                                              | 3.8     | nothing to do; the manual mentions it                                                                   | dotfiles    |
| jemalloc is required on macOS (fixes a crash entering copy mode, tmux/tmux#5385)                                                                                                                  | 3.7c    | nothing to do: a new transitive formula on the Intel Mac                                                | host config |
| `display-panes -b` removed, `%%` quoting in templates, `active-pane` flag removed, JSON layout strings, `after-queue` hook removed                                                                | 3.8     | nothing to do: no caller and no aoe code uses them                                                      | —           |
| `display-popup`, `split-window`, `new-session`, `allow-passthrough`, `focus-events`, `default-terminal`, `status-right` formats                                                                   | 3.8     | nothing to do: unchanged                                                                                | —           |
| Modal and floating panes, `remain-on-exit failed-key`, `switch-mode` on prefix Tab and S-Tab, OSC 133 events, monitor hooks                                                                       | 3.8     | to evaluate later: `failed-key` for `wsh`, a modal pane for gh-dash (decision 15); the rest not adopted | dotfiles    |

### terminal-notifier 2.0.0 → 3.1.0

Read: GitHub releases 3.0.0 and 3.1.0, `AppDelegate.m` at 3.1.0, the formula and its history, issues
#300, #328, #329 and #330, and the oh-my-zsh `bgnotify` plugin.

| Finding                                                                                                                                                                                                                                      | Version | Class                                                                                       | Lands       |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- | ------------------------------------------------------------------------------------------- | ----------- |
| Rebuilt on UserNotifications: needs a notification permission. Not determined: the call waits for the dialog with no bound. Denied: exit 3 at once                                                                                           | 3.0.0   | breaking: grant the permission by hand on each host; denied on the work Mac today           | host config |
| The 2.0.0 permission probably does not carry over: unsigned → ad-hoc signed, and the entry is tied to the Cellar path. The 3.1.0 CLI can fail until the app is opened once (issue #330). `tccutil reset` does not work for Homebrew installs | 3.0.0   | breaking: same step                                                                         | host config |
| Failures go to stderr and exit codes 2 to 6; AoE discards both                                                                                                                                                                               | 3.0.0   | breaking: nothing reports a lost permission                                                 | dotfiles    |
| `-sound NAME` goes straight to `UNNotificationSound`; on macOS 27.2 a user reports no sound at all (issue #300, open). Not verified on either Mac                                                                                            | 3.0.0   | breaking risk: the "distinct sound" requirement may stop holding; the apply tests it by ear | dotfiles    |
| `-group` replaces the delivered notification with the same id; without it they stack                                                                                                                                                         | 3.0.0   | nothing to do: all three hooks pass `-group` since group 4wv                                | dotfiles    |
| The formula needs Xcode and the active developer directory set to it                                                                                                                                                                         | 3.0.0   | breaking for the Intel build: `sudo xcode-select -s`                                        | host config |
| `-sender` and `-appIcon` ignored with a warning; bgnotify passes `-sender` only under iTerm and Apple Terminal                                                                                                                               | 3.0.0   | nothing to do under Ghostty                                                                 | —           |
| A message starting with `[`, `(`, `{` or a quote exits 2; bgnotify sends the command line as the message                                                                                                                                     | 3.0.0   | nothing to do: a rare missed notification                                                   | —           |
| `-activate`, `-execute`, `-open` fire reliably on click                                                                                                                                                                                      | 3.0.0   | adopt: `-activate` (decision 11)                                                            | dotfiles    |
| `-in` / `-at` schedule a notification; a later post to the same group cancels it                                                                                                                                                             | 3.1.0   | to evaluate later (decision 15)                                                             | dotfiles    |
| `-action`, `-reply`, `-timeout`                                                                                                                                                                                                              | 3.0.0   | not adopted: they wait, and concurrent waiters cross answers (issue #329)                   | —           |
| `-diagnose` reports authorization, exit 3 when unauthorized                                                                                                                                                                                  | 3.0.0   | adopt: the post-upgrade check and the `chezmoi apply` warning (decision 5)                  | dotfiles    |

### libevent 2.1.13 → 2.1.13_1, utf8proc 2.11.3 → 2.12.0, jemalloc (new)

Read: the formula commits, and utf8proc's 2.12.0 release notes.

| Finding                                                                                                             | Version  | Class                                                                                             | Lands |
| ------------------------------------------------------------------------------------------------------------------- | -------- | ------------------------------------------------------------------------------------------------- | ----- |
| libevent: same tarball, `openssl@3` → `openssl@4`. tmux links only `libevent_core`, which has no openssl dependency | 2.1.13_1 | nothing to do                                                                                     | —     |
| utf8proc: Unicode 18, grapheme rule GB9c, `utf8proc_free`; `libutf8proc.3.dylib` keeps major 3                      | 2.12.0   | nothing to do: no soname change, so the tmux build pulls it in (rule from group 3 does not apply) | —     |
| Only aoe and tmux use either library; aoe's binary links neither                                                    | —        | nothing to do                                                                                     | —     |

Consumers: `dot_local/lib/ghd-aoe.ts`; DATF `plugins/autonomous/src/sessions/aoe.ts`;
`dot_claude/modify_settings.json.tmpl` (hooks); `dot_config/private_agent-of-empires` (config
merge and theme); `dot_tmux.conf`; gh-dash's `tmux split-window` and `display-popup` bindings; the
`wsh` function; oh-my-zsh `bgnotify`.
