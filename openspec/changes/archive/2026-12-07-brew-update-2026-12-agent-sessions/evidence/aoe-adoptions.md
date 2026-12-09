# agent-of-empires v1.26.0: six adoption candidates (fact sheet)

Source: /private/tmp/claude-501/s/699181641536/scratchpad/src/aoe-v1.26.0 (tag v1.26.0, commit 3ff3a297, "chore: release v1.26.0 (#5870)").
All path:line cites are at that tag unless marked "v1.14.0". PRs read via `gh api`: #4831, #4778, #4924, #4921, #3589, #3599, #4692.
Local facts (read-only): brew has `aoe 1.14.0`; `/usr/local/bin/aoe -> ../Cellar/aoe/1.14.0/bin/aoe`; app dir is `~/.config/agent-of-empires` (no `~/.agent-of-empires`); no aoe plist in `~/Library/LaunchAgents`; `~/.config/agent-of-empires/sounds/` already holds the 10 bundled .wav files.

Cross-cutting facts that affect several items

- In 1.26 the Daemon is mandatory and auto-started by the CLI and the TUI (docs/adr/0004-cli-writes-through-the-daemon.md:9-12, docs/quick-start.md:40). Opt out: `--no-autostart` / `AOE_NO_AUTOSTART=1` (src/cli/definition.rs:71-81).
- Status hooks (`[status_hooks] on_*`) are fired by the daemon in 1.26 (src/server/runtime.rs:387-400), so they run with the daemon's environment. Sounds are still fired only by the TUI (see item 2).
- A live daemon blocks schema migration: "…; schema migration refused. Run `aoe serve --restart` with the new binary, or stop the daemon through its manager" (src/migrations/mod.rs:403-407, 478-496). 1.14.0 ends at migration v023; 1.26.0 ends at v063 (src/migrations/ listing in both clones), so the 1.14 -> 1.26 upgrade runs 40 migrations.

---

## 1. Daemon as a login service on macOS

Commands

- `aoe daemon start|stop|status|restart` are pure aliases, rewritten after arg parsing into `aoe serve --daemon|--stop|--status|--restart` (src/cli/definition.rs:250-255, 302-325; PR #4831 body). They take no exposure flags.
- There is NO `aoe daemon install`, no shipped plist, nothing in the binary that writes `~/Library/LaunchAgents`. `rg -i 'launchd|LaunchAgents|launchctl|\.plist'` over the tree finds only docs and comments. PR #4831 body: units "live in docs/guides/web-dashboard.md rather than as shipped files or an install verb, which keeps this change free of binary-path, upgrade and packaging policy".
- The homebrew-core formula (Formula/a/aoe.rb, default branch, read today, already at v1.26.0) has no `service do` block, so `brew services` is not an option. (Read via gh api; not pinned to a commit.)

Documented plist (docs/guides/web-dashboard.md:205-218)

- Path `~/Library/LaunchAgents/com.agentofempires.daemon.plist`, Label `com.agentofempires.daemon`, ProgramArguments `[/path/to/aoe, serve]`, RunAtLoad true, KeepAlive `{SuccessfulExit: false}`. Load with `launchctl bootstrap gui/$(id -u) "$HOME/Library/LaunchAgents/com.agentofempires.daemon.plist"`.
- It must be foreground `aoe serve`, "no --daemon and no exposure flags", path "from `command -v aoe`" (web-dashboard.md:185). `command -v aoe` gives the Homebrew bin symlink (/usr/local/bin/aoe on Intel, /opt/homebrew/bin/aoe on arm64), which survives upgrades; a Cellar path would not. The docs do not discuss Cellar vs symlink; that is my reading of "command -v".
- The plist as documented has no EnvironmentVariables. The doc warns: "The daemon inherits the service manager's PATH, so set it to include tmux and your agents" (web-dashboard.md:220). Also docs/guides/configuration.md:383 ("A daemon started by systemd, launchd, cron… inherits that launcher's environment, not your shell's") and docs/guides/worktrees.md:75. Consequence for this setup: status hooks run in the daemon (src/server/runtime.rs:387-400), so `terminal-notifier` must be on the plist PATH, as must tmux, claude, node/nvm, and any `sandbox.environment` passthrough vars (CLAUDE_CONFIG_DIR, NVM_DIR) because forwarding is "a passthrough, not a store" (configuration.md:383).

What the documented plist exposes

- Plain `aoe serve` is the TCP mode: localhost-only bind (web-dashboard.md:19), port from `--port`, `AOE_SERVE_PORT`, `[serve] port`, else 8080 (configuration.md:558-566; src/cli/serve.rs:46), token auth with the token in `<app_dir>/serve.token` (web-dashboard.md:235), and it serves the web dashboard, which "exposes terminal access" (web-dashboard.md:226).
- To run a service with no TCP listener and no dashboard use `aoe serve --core-only` (docs/cli/reference.md:1796; web-dashboard.md:48-52). The docs' plist does not use it; adding it is my suggestion, not upstream's.
- By contrast an auto-started daemon is private (Unix socket only) unless a global service opt-in asks for TCP: "With no inbound service enabled, or with the registered aoe.web plugin disabled, they stay private" (web-dashboard.md:54); the opt-in named in the docs is `[web] mcp_enabled = true` (docs/guides/mcp-control.md:9-14).

"Service settings"

- The phrase appears once: "fresh automatic acquisition fails instead of choosing default service settings" (mcp-control.md:26). It means the global settings that decide what an auto-started daemon serves (web.mcp_enabled, the aoe.web plugin enable state, `[serve] port`). ADR 0004:22 calls "Web serving and Tunnel" Daemon settings; persisting them is tracked separately in upstream issue agent-of-empires/agent-of-empires#4476 (web-dashboard.md:68). There is no separate "service" config table. Not verified beyond these three places.

Interaction with CLI autostart (#4778)

- Autostart only spawns when no local daemon answers (docs/api.md:296, 304); with the launchd daemon up, CLI and TUI reuse it.
- "Control a manager-owned daemon with systemctl --user or launchctl, not aoe daemon: with … SuccessfulExit=false a stop through aoe leaves the unit inactive, and aoe daemon start would run a second, unmanaged daemon" (web-dashboard.md:220). After an `aoe serve --stop`, the next CLI/TUI call auto-starts an unmanaged detached daemon (ADR 0004:21), and the launchd job stays down until re-kicked.
- Autostart spawns `std::env::current_exe()` with setsid (src/cli/serve.rs:2099-2125). Whether that path is the symlink or the Cellar path on macOS: not verified.

Interaction with upgrades

- Homebrew replaces the binary on disk; the running daemon keeps the old code. New client vs old daemon is detected as protocol skew (src/daemon/mod.rs:148-153, 160-165) and shown in the TUI as "Outdated" (web-dashboard.md:32).
- Remedy depends on who launched it (src/cli/serve.rs:1412-1425; src/daemon/mod.rs:198-207): aoe-launched daemon with a replayable `serve.launch` record -> TUI `r` or `aoe serve --restart` restarts in place; anything else -> `External`: "for a Daemon aoe didn't start it says to restart it from its terminal or service manager" (web-dashboard.md:32). A foreground `aoe serve` "writes only the PID file" (src/cli/serve.rs:996-997), so a launchd daemon is always External: aoe will not restart it for you.
- Migrations: a new binary refuses to migrate while any daemon is live (src/migrations/mod.rs:478-496). For an aoe-managed daemon an interactive terminal gets "Restart the daemon now? [y/N]" (src/cli/migrate.rs:31-50, 80-87). For a launchd daemon `managed()` is false, so the command just fails with the refusal message until the service is restarted.

Stop/restart for a schema migration

- launchd-owned: `launchctl kickstart -k gui/$(id -u)/com.agentofempires.daemon` after the brew upgrade (new process = new binary via the symlink; foreground `aoe serve` runs migrations itself at startup, src/main.rs:418, 494-509), or `launchctl bootout gui/$(id -u)/com.agentofempires.daemon` before and `bootstrap` after. The launchctl verbs other than `bootstrap` are standard macOS, not from the aoe docs.
- aoe-owned (autostart, the default): `aoe daemon stop` before `brew upgrade`, or `aoe serve --restart` / answer `y` after it.
- tmux sessions and workers outlive a daemon stop (ADR 0004:21), so stopping the daemon does not kill running agents.

Risks

- Written outside the app dir: only the plist you create by hand. Process left running: the daemon, restarted by launchd on any non-zero exit.
- Network listener on 127.0.0.1:8080 with terminal access unless `--core-only`.
- Wrong PATH silently breaks status hooks, tmux discovery and agent launches from the daemon.
- Per-machine plist content (different brew prefix on Intel vs arm64).
- Upgrades need an explicit launchctl restart; aoe refuses to do it.

Minimal adoption

- Cheapest: do nothing. Autostart already gives a daemon whenever aoe is used; it just is not up at login.
- Login service: plist from web-dashboard.md:207-218 with `/usr/local/bin/aoe` (Intel) or `/opt/homebrew/bin/aoe` (arm64), optionally `serve --core-only`, plus an `EnvironmentVariables` PATH containing the brew bin dir and the dirs of tmux, claude, terminal-notifier; then the `launchctl bootstrap` line above. Add a kickstart step to the brew-upgrade procedure.

---

## 2. Sound controls (#4924)

Every key under `[sound]` at v1.26.0 (src/sound/config.rs:19-154; defaults 156-182)

| key                                                                                                             | type                              | default                                          | notes                                                |
| --------------------------------------------------------------------------------------------------------------- | --------------------------------- | ------------------------------------------------ | ---------------------------------------------------- |
| enabled                                                                                                         | bool                              | false (`#[serde(default)]`, config.rs:25-31)     | master switch                                        |
| on_start, on_running, on_waiting, on_idle, on_error                                                             | optional string                   | unset                                            | "Specify file name with extension" (config.rs:33-56) |
| on_approval                                                                                                     | optional string                   | unset                                            | "Acp only. Played in the browser" (config.rs:58-63)  |
| server_enabled                                                                                                  | bool                              | true (config.rs:65-68)                           | play on the machine running aoe                      |
| browser_enabled                                                                                                 | bool                              | true (config.rs:70-78)                           | web dashboard tab                                    |
| server_volume                                                                                                   | f64                               | 1.0, 0.1-1.5 step 0.1 (config.rs:80-88, 196-206) | not serialized when 1.0                              |
| browser_volume                                                                                                  | f64                               | 1.0 (config.rs:90-97)                            | browsers cap at 1.0                                  |
| browser_scope                                                                                                   | all / other_sessions / hidden_tab | all (config.rs:6-13, 99-108)                     | browser only                                         |
| server_start_enabled, server_running_enabled, server_waiting_enabled, server_idle_enabled, server_error_enabled | bool                              | true (config.rs:110-133)                         | per-event, host                                      |
| browser_approval_enabled, browser_waiting_enabled, browser_idle_enabled, browser_error_enabled                  | bool                              | true (config.rs:135-153)                         | per-event, browser                                   |

- The old `volume` key was split; migration v049 seeds `server_volume`/`browser_volume` (PR #4924 body). The removed `mode` key still parses (config.rs:213-227).
- Not present in v1.14.0: `rg server_enabled` over the v1.14.0 clone returns nothing.

Serde defaults asked for

- `sound.enabled`: `#[serde(default)]` bool -> false (src/sound/config.rs:25-31; Default impl :159).
- `status_hooks.enabled`: `#[serde(default)]` bool -> false (src/status_hooks.rs:45-49).
  Both are set to true by MANAGED today, so neither depends on the default.

Events with sounds on the host

- Starting, Running, Waiting, Idle, Error. Unknown, Stopped, Deleting, Creating play nothing (src/sound/mod.rs:32-52).

Who plays them

- Only the TUI. The only callers of `play_for_transition` are src/tui/home/status.rs:661 and :951. Docs: "Only the TUI triggers these, and audio does not work over SSH" (docs/sounds.md:35). With no TUI open, nothing plays on the host; the daemon never plays host sounds. Being attached inside a session's tmux does not count as the TUI being open unless the aoe home TUI process is still running: not verified which case applies when attached.
- Browser sounds need an open dashboard tab (docs/sounds.md:36), so they are irrelevant without the web dashboard.
- Applies to terminal-view Claude sessions on macOS: yes for the server target.

Player on macOS

- `afplay -v <volume> <path>` (src/sound/playback.rs:6-11), spawned on a detached thread, stdout/stderr to null (playback.rs:93-119). No listener, nothing left running after the clip ends.

Where files come from

- `<app_dir>/sounds/` (src/sound/discovery.rs:7-9), i.e. `~/.config/agent-of-empires/sounds/` on this machine (app-dir rule src/session/mod.rs:335-358: the XDG dir wins when it exists). docs/sounds.md:11 names `~/.agent-of-empires/sounds/` for macOS, which is only the fallback.
- `aoe sounds install` downloads 10 files (start, running, waiting, idle, error, spell, coins, metal, chain, gem .wav) from `raw.githubusercontent.com/agent-of-empires/agent-of-empires/main/bundled_sounds`, skipping files that already exist (src/sound/bundled.rs:5-42). That is the `main` branch, not the tag. Only .wav and .ogg are listed (discovery.rs:26-27).
- `aoe sounds list`, `aoe sounds test <name>` (src/cli/sounds.rs:8-22).

Distinct sound per event

- Unset `on_*` = a RANDOM file from the sounds dir on each transition (src/sound/mod.rs:17-30; docs/sounds.md:27). With the current config (`enabled = true`, nothing else) every Starting/Running/Waiting/Idle/Error transition already plays a random one of the ten clips whenever the TUI is open.
- Docs and code disagree on the value format. docs/sounds.md:27 says "reference them by filename without the extension" and the example is `on_error = "error"`; src/cli/sounds.rs:19 says "(without extension)". The code joins the value to the dir verbatim (`dir.join(filename)`, discovery.rs:38-46), the installed names include the extension (discovery.rs:28-29), the field docs say "Specify file name with extension" (config.rs:33), and `aoe sounds test` checks `sounds.contains(name)` against names with extensions (src/cli/sounds.rs:102-104). By the code, `on_error = "error"` finds no file and plays nothing (playback.rs:94-97, debug log only). Use `"error.wav"`. I did not run the binary to confirm.

Risks

- Sound and `terminal-notifier -sound` double up: on_waiting already plays Glass and on_error Basso through status hooks, and those fire from the daemon regardless of the TUI.
- Running fires on every Idle -> Running flip; with a fleet this is noisy. `server_running_enabled = false` and `server_start_enabled = false` are the per-event mutes.
- TUI + dashboard tab each play their own sound (docs/sounds.md:40).

Minimal adoption (MANAGED additions)

```toml
[sound]
enabled = true
on_waiting = "waiting.wav"
on_idle = "idle.wav"
on_error = "error.wav"
server_start_enabled = false
server_running_enabled = false
browser_enabled = false
```

Or, to silence aoe's own sounds and keep only terminal-notifier: `server_enabled = false`.

---

## 3. session.startup_recovery_wake (#4921) and session.restart_wake_message

Keys

- `session.startup_recovery_wake`: bool, `#[serde(default)]` -> false (src/session/config/mod.rs:1773-1782, default :2376). Global and profile only; a repo config can neither enable nor disable it (src/session/config/repo_config/mod.rs:642-655; docs/guides/configuration.md:105). New since 1.14 (absent from the v1.14.0 clone).
- `session.restart_wake_message`: string, default `"wake up: pick up what you were doing"` (config/mod.rs:1762-1771, 2425-2427). Empty string disables the message for explicit restarts and for recovery (configuration.md:106). Exists in v1.14.0 (src/session/config.rs:1169 there). The live file already holds the default.

What startup recovery restores (terminal view)

- Runs once at daemon startup (src/server/startup.rs:1200, 1308), under a cross-process lock `<app_dir>/.recovery.lock` (src/session/recovery.rs:19-46).
- Candidates: sessions with no live tmux pane (src/server/startup_recovery.rs:225-232) that also pass `is_recovery_candidate`: not structured, not archived/snoozed/trashed, status != Stopped, agent supports native resume, and a valid recorded `agent_session_id` that has not already failed a resume probe (src/session/recovery.rs:49-63). So sessions without a captured conversation id are not recovered, and deliberately Stopped ones are left alone.
- Skips sessions whose agent process is still alive on an orphaned tmux server (startup_recovery.rs:242-263) and sessions already attempted this boot: a per-boot ledger in `<app_dir>/recovery_attempts/<boot id>` (recovery.rs:141-197; boot id is `kern.bootsessionuuid` on macOS, src/process/macos.rs:2932-2944). So it is one attempt per session per boot; restarting the daemon again in the same boot does not retry.
- A daemon restart with the tmux server still up recovers nothing, because the panes are live. It matters after a reboot, a tmux server death, or a killed pane.
- Recovery = a restart through the normal start cascade with reason `startup_recovery` (src/server/api/sessions/lifecycle.rs:3104-3113, 3379), 3 sessions at a time (`STARTUP_RECOVERY_CONCURRENCY = 3`, recovery.rs:220). The tmux session is recreated and Claude is launched with `--resume <id>` (Claude's resume strategy is the `--resume` / `--session-id` pair, src/agents.rs:648-652). Outcomes are Fresh, Resumed or FreshAfterFailedResume (lifecycle.rs:4159-4165), so a failed resume can come back as a new empty conversation.
- This happens whether or not the wake key is set: "Off still restores the pane, honoring native resume settings, without sending a new prompt" (configuration.md:105).

What the wake does

- After a successful recovery restart, if `startup_recovery_wake` is true and the message is non-empty, the daemon types `restart_wake_message` into the pane and presses Enter once the pane is ready (lifecycle.rs:3116-3131, 4158-4185; src/session/restart.rs:17-19, 113-119).
- It goes to every recovered session, not only those that were Running. PR #4921 body: the old behaviour "injected prompts after reboot or Daemon restart, including for Idle or Waiting sessions"; the PR only gates it, it does not filter by prior status, and `select_restart_wake_message` takes no status input (lifecycle.rs:3116-3131).
- Explicit restarts (CLI, TUI, API) always send the wake message unless the caller passes one or the message is empty; that is unchanged (lifecycle.rs:3121-3129).

Cost and risk of enabling

- After a reboot every recoverable session gets a prompt at about the same time, three at a time: each spends a turn on a resumed (uncached) context, and a session that was Idle (finished) or Waiting on a question is told to "pick up what you were doing", which may make it act on a question it had asked you. The code has no rate-limit awareness for terminal sessions on this path (none found in lifecycle.rs:4158-4185); `acp.rate_limit_auto_resume` is ACP-only.
- Needs the daemon to start after boot to do anything, so in practice it fires when you first run `aoe`, or at login if item 1 is adopted. Items 1 and 3 together mean agents resume and spend tokens at login without anyone at the keyboard.

Minimal adoption

- Recommended reading of the facts: leave `startup_recovery_wake` at false (the 1.26 default); recovery still recreates panes with `--resume`. To opt in: `[session] startup_recovery_wake = true`. To stop explicit restarts from prompting too: `restart_wake_message = ""`.

---

## 4. session.auto_stop_idle_secs (and acp.auto_stop_idle_secs)

Which applies

- `session.auto_stop_idle_secs`: terminal (plain tmux) sessions. u32 seconds, default 0 = disabled (src/session/config/mod.rs:1712-1726, 725-727; docs/guides/configuration.md:90, 104). Per-profile resolvable (src/server/idle_reap.rs:43-56).
- `acp.auto_stop_idle_secs`: structured-view workers only. Default 3600 in code (config/mod.rs:629-643, 733-735), same in v1.14.0 (src/session/config.rs:583-585). The live file has `acp.auto_stop_idle_secs = 0`, which is not the code default; where that 0 came from is not verified. It has no effect on terminal sessions: the reaper skips structured rows and the plain path refuses them (src/session/idle_reap.rs:30-32, 106-111).

What "idle" means

- Status must be exactly `Idle`. Running, Waiting and Error never qualify (idle_reap.rs:72-74; test table :145-147). A session waiting for input is not idle and is never stopped.
- Age is measured from the later of `idle_entered_at` and `last_accessed_at` (idle_reap.rs:78-84). `last_accessed_at` is stamped on attach or send-keys (src/session/instance/flags.rs:140-158).
- A session with an attached tmux client is spared (idle_reap.rs:38-41, 75-77).
- Evaluated by the daemon about once a minute (`SESSION_IDLE_REAP_INTERVAL = 60s`, src/server/idle_reap.rs:7-9, 21-24); "Needs the Daemon running" (config/mod.rs:1724). Up to 4 stops in parallel (idle_reap.rs:11-12).

Minimum value

- Schema `min = 0` (config/mod.rs:1721); no floor above 0 in the decision code (idle_reap.rs:69-71, 85-86). Any value >= 1 is accepted; effective granularity is the 60 s sweep.

What stop does

- Row is claimed and set to `Stopped` under the storage lock (idle_reap.rs:94-126), then `Instance::stop()` runs: flushes the published conversation id, kills the tmux session (`session.kill()`), releases the scope, stops the sandbox container if any (src/session/instance/kill.rs:462-517, 219-226). On a failed kill the row is flipped to Error (src/server/idle_reap.rs:107-110).
- The row stays as "a restartable Stopped row" (configuration.md:104). Restart goes through the same cascade as any restart, so Claude resumes with `--resume` when a conversation id was recorded (src/agents.rs:648-652), and an explicit restart also sends `restart_wake_message` unless it is empty (lifecycle.rs:3121-3129).
- Stopped sessions are excluded from startup recovery (src/session/recovery.rs:59), so they stay stopped across reboots until restarted by hand.
- Lost on stop: the tmux scrollback, any text typed into Claude's prompt but not sent, and background shells or dev servers the agent started inside that tmux session. This follows from the tmux session being killed (kill.rs:221); upstream does not list these effects, and I did not test it.
- No status hook for it: Stopped is not one of the hook or sound targets (src/sound/mod.rs:43).

Risk summary

- Low for conversation loss when the id was captured; real for anything living only in the tmux session. A finished session you meant to read later is spared only while a client is attached.

Minimal adoption

```toml
[session]
auto_stop_idle_secs = 43200 # 12 h; docs example is 7200 (configuration.md:90)
```

---

## 5. session.pre_trust_agent_folders (#3589, #3599)

Key

- `session.pre_trust_agent_folders`: bool, `#[serde(default)]` -> false (src/session/config/mod.rs:1156-1170, default :2336). New since 1.14 (absent from the v1.14.0 clone). Marked as an elevation in the web settings: "lets a repo's own hooks run unprompted on the host" (config/mod.rs:1167).

Exactly what it writes for Claude Code

- `projects["<canonical project path>"].hasTrustDialogAccepted = true`, merged into the existing JSON; nothing else is touched and no write happens if the value is already there (src/hooks/trust.rs:105-130, 12-34).
- File: `<dir>/.claude.json` where `<dir>` is, in order, the session tool's `session.agent_config_dir` entry, then `CLAUDE_CONFIG_DIR`; with neither, `~/.claude.json` (trust.rs:164-182).
- It does honour `CLAUDE_CONFIG_DIR`: read from the session's resolved host environment first, then from aoe's own process environment (src/hooks/mod.rs:109-115). With the daemon doing launches in 1.26, "aoe's own environment" is the daemon's, which under launchd is not your shell's (see item 1). A wrapper that exports the variable after aoe has chosen the file is not seen; that is what `session.agent_config_dir` is for (PR #3599 body; docs/guides/configuration.md:233).
- The project path is `fs::canonicalize(project_path)`, i.e. symlinks resolved (src/session/instance/hooks.rs:766-768).
- Codex and Gemini get their own records (`[projects."<path>"].trust_level = "trusted"` in config.toml; `trustedFolders.json`) (trust.rs:57-103, 132-157, 183-199). Other agents: no-op (trust.rs:200).

When

- On each host launch of a session, in the pre-launch hook step (src/session/instance/hooks.rs:372-377), for that session's own project path only. Sandboxed sessions return early here and are handled against their staged config regardless of the setting (hooks.rs:753-756; configuration.md:124). "Pre-trusts each host Session's folder when it starts, worktree or not" (config/mod.rs:1168).
- "The record outlives the session" (configuration.md:124); nothing removes it.

What trust it grants

- It removes Claude Code's "trust this folder?" startup dialog for that directory.
- It activates the repo's own `.claude/settings.json`: hooks and `permissions.allow` rules. PR #3589 body: "a pre-trusted workspace runs that file's hooks unprompted. Confirmed against 2.1.251 with a marker-file SessionStart hook: untrusted did not run it, pre-trusted did."
- It does not approve project MCP servers: "A repo's .mcp.json still asks per server and permission modes are unchanged" (PR #3589 body; configuration.md:124; docs/guides/sandbox.md:135). The code writes only `hasTrustDialogAccepted`, no `enabledMcpjsonServers` or similar (trust.rs:119-122, comment :108-109).
- The one-time Bypass Permissions screen on a first yolo start is never pre-accepted (configuration.md:124).
- Upstream's claims about Claude Code behaviour were tested by them on 2.1.251; I did not re-test against the installed Claude Code.

Without it

- A new folder opens on the trust dialog and "a session's initial prompt is not typed: the session records initial_prompt_error_code agent_folder_not_trusted" (configuration.md:124; src/server/session_service.rs:3151-3152).

Concurrency with Claude Code and claude-swap

- aoe does read-modify-write of the whole file under an flock on a sibling lock file: `path.with_extension("json.lock")` on the symlink-resolved path, mode 0600 (src/hooks/config_io.rs:57-62, 136-163; trust.rs:118). For `~/.claude.json` that creates `~/.claude.json.lock` next to it (derived from `with_extension`; not observed on disk).
- That lock only excludes other aoe writers. Claude Code and claude-swap do not take it, so a concurrent write by either can be lost, or aoe's rewrite can drop a change they made between aoe's read and write. The window is one small JSON rewrite per session launch, and only when the entry is not already present (trust.rs:28-30).
- The file is re-serialized with `serde_json::to_string_pretty` (trust.rs:31), so key order and formatting may change on first write. Whether `write_file` is atomic (temp + rename) was not verified.
- If claude-swap swaps `~/.claude.json` per account, the trust record lands only in the copy that is live at launch; other accounts' copies will still prompt. Not verified against claude-swap's storage layout.

Minimal adoption

```toml
[session]
pre_trust_agent_folders = true
```

Only sensible if every directory you start sessions in is one you would trust by hand, since a cloned third-party repo's `.claude/settings.json` hooks then run at session start with no prompt.

---

## 6. Plugins

Verbs (src/cli/plugin.rs:26-97; docs/plugins.md:11)

- `aoe plugin list | info <id> | logs <id> | enable <id> | disable <id> | install <source> [--yes] [--dev] | update <id> [--yes] | uninstall <id> | job <job_id> | hash <dir> | discover [term] | outdated`.
- Sources: `gh:owner/repo` (latest stable GitHub release), `gh:owner/repo@ref` (unverified, asks to confirm), or a local directory (docs/plugins.md:54-60). No arbitrary git URLs (plugins.md:77).
- install/update/uninstall run only through the daemon, which is auto-started if needed (plugins.md:62-64).
- Also manageable in the TUI ("Manage plugins" in the command palette, Plugins settings tab) and the web Plugins tab (plugins.md:12-13).

Where they live

- `<app_dir>/plugins/<id>/`; resolved commit, manifest hash and release asset in `<app_dir>/plugins.lock`; enable state and settings under `[plugins."<id>"]` in config.toml (plugins.md:15, 253). Worker stderr in `<app_dir>/plugin-workers/<id>_<uuid>.log`, five newest kept (plugins.md:36-38). Recovery journals `.plugin-publication-active`, `.plugin-staging-active`, `.plugin-recovery-required` in the app dir (plugins.md:145, 163, 228). The live app dir already has `plugin-workers/` and `plugin_events.db` from 1.14.
- config.toml gains `[plugins.*]` tables written by aoe; MANAGED does not touch them, so the overlay keeps working.

Featured index

- `plugins/featured.toml`, "compiled into the aoe binary"; each entry is a maintainer attestation of an exact source tree hash, and is the only way a non-dev install can claim the reserved `aoe.*` / `agent-of-empires.*` namespaces (plugins/featured.toml:1-20). Shown as `featured` in `aoe plugin list` (plugins.md:46).
- Entries at v1.26.0 (plugins/featured.toml:28-107), with the manifest of the newest pinned version read from each plugin repo at its tag:
    1. `agent-of-empires.github`, pins 0.1.0 to 2.5.0 (23 versions; 1.1.0 deliberately unpinned). PR and issue state per session. Capabilities net, runtime.worker, session.read, notifications, browser_open. UI: row-badge, pane, row-column, sort-key, six filter-facets. Python worker built into `.aoe-build/venv` with pip at install.
    2. `agent-of-empires.cron` 1.0.0. "Run Agent of Empires sessions on a cron schedule." Capabilities runtime.worker, session.create, session.prompt, session.unattended. Creates structured sessions (`session.create` is "a host-owned structured session", docs/plugin-api.md:174).
    3. `agent-of-empires.kanban` 1.0.0. See below.
    4. `agent-of-empires.linear` 0.1.0. Resolves Linear issues from branches, commits and PRs. Capabilities runtime.worker, net, session.read, process.spawn, fs.read, browser_open. UI: row-badge, pane.
    5. `agent-of-empires.aoe-freebuf` 0.1.1, 0.1.2. Integration for the FreeBuff agent. Not relevant to Claude.
    6. `agent-of-empires.omp` 0.5.0. Oh My Pi status and replies. Not relevant to Claude.
    7. `agent-of-empires.opencode` 0.1.0, 0.1.1. OpenCode status and replies. Not relevant to Claude.
- Bundled (not in featured.toml): `aoe.web`, the dashboard's management marker, enabled in every release binary (plugins.md:42; plugins/aoe-web/aoe-plugin.toml).

Kanban plugin (`agent-of-empires.kanban` 1.0.0, #4692)

- "A kanban Board of your Sessions for the Agent of Empires web dashboard"; adds a Board page via the `page` UI slot, backed by a Node worker (plugin-kanban README.md at v1.0.0). Manifest: api_version 16, `aoe_version = ">=1.20.0, <2.0.0"`, capabilities runtime.worker, session.read, session.write, session.message; one `[[ui]] slot = "page"`; runtime `node dist/worker.js`, `system = true`, no build step (plugin-kanban aoe-plugin.toml at v1.0.0). Needs Node 22+ on the daemon's PATH (docs/plugins.md:48).
- Cards are sessions; Stage columns are sticky, Signal columns pull cards in by rules (Waiting, Error, unread, pending approvals) (README at v1.0.0).
- Web only. A `page` is "A full dashboard view rendered from a plugin HTML file", opened at `/plugins/{id}/{page_id}` in a sandboxed iframe (docs/plugin-api.md:617, 633-635). The TUI has no surface for it (src/tui/plugin_ui.rs:1-8). Without the web dashboard the kanban plugin shows nothing.
- It cannot install on 1.14.0 (needs >=1.20.0).

What a plugin can do

- Capabilities (docs/plugin-api.md:157-179): runtime.worker, session.read, session.write, config.read/write, process.spawn, net, fs.read, fs.write, clipboard.read/write, notifications, browser_open, composer.read/write, acp.capabilities.read/probe, session.create, session.prompt, session.unattended, session.message (types text into any session, including terminal ones, "as plain terminal input, with no attribution", plugin-api.md:386), session.integration, mcp.rewrite (sees MCP server secrets).
- Worker processes: a long-lived child of the daemon speaking JSON-RPC on stdio. "Workers only run under aoe serve" (plugins.md:36); in 1.26 that daemon is auto-started, so workers run during TUI-only use too.
- Build steps at install run unsandboxed: "Approved build commands remain unsandboxed; process custody does not guarantee containment of malicious commands" (plugins.md:138-140). Install may download a pinned Node if none is found (plugins.md:255). Up to 1 GiB staging (plugins.md:187).
- Network: only what the worker does with `net`; a plugin does not add a listener to aoe. The capability grants are consent records enforced on host RPCs; I did not verify any OS-level sandbox on the worker process itself.

Does the UI need the web dashboard

- TUI renders: row-badge labels and row-column text in the session list, notifications as toasts, pane and home-pane blocks in a read-only overlay (actions shown as inert `[action] <label>`), status-bar and detail-badge text in structured view, sort-key in the remote-home picker, and plugin settings. "Other slots have no native TUI surface" (src/tui/plugin_ui.rs:1-8; docs/plugin-api.md:231, 713, 810).
- Web only: page, card, header-start, composer-status, filter-facet (plugin-api.md:603-617 and the TUI list above).

Trust and consent

- Bundled = `builtin`, fully trusted. Installed = `community`, untrusted: "install prompts once to grant that exact set"; `--yes` skips the prompt; unknown capabilities are rejected (plugins.md:274). Validation labels: builtin, featured, community, local, dev (plugins.md:283).
- The grant is pinned to the installed manifest; an update that changes capabilities, build steps, UI slots, runtime or trust must be re-approved, and approval is pinned to the exact fetched content (plugins.md:276).
- GitHub sources are pinned to an exact commit (plugins.md:253). Featured = hash-verified against the compiled-in index; an unlisted hash of a featured id is treated as community, and reserved-namespace ids then refuse to install (plugins/featured.toml:9-13).
- Plugins with agent integrations need explicit approval showing the command they will run (docs/plugin-api.md:69).

updates.auto_update_plugins

- bool, `#[serde(default)]` -> false, global only (src/session/config/mod.rs:3128-3142). The live file already has `auto_update_plugins = false`.
- When true, the daemon at startup checks installed external plugins and applies only updates needing no new consent; anything changing capabilities, build steps or UI slots is skipped and surfaced as "Update for <id> needs approval" (src/plugin/auto_update.rs:1-9, 32-40, 154-167). A repo config cannot set it (repo_config/mod.rs:615, 730-751).
- Note it is independent of `updates.update_check_mode = "off"`: whether "off" also suppresses the plugin sweep's network calls was not verified.

Useful without the web dashboard?

- kanban: no (page slot only).
- cron: runs headless, but it creates structured (ACP) sessions and needs the high-severity `session.unattended` grant; not a fit for a terminal-view workflow.
- github: yes in part. Row badge and row-column text render in the TUI session list and the pane renders read-only; clicking, filter facets and pane actions are web-only. Costs: `net` capability, a pip-built Python worker, GitHub API polling. Needs aoe >=1.14.0 (2.x line).
- linear: yes in part (row badge, read-only pane); needs `net`, `process.spawn`, `fs.read`.
- freebuf, omp, opencode: only for those agents.

Minimal adoption

- None required. To try one: `aoe plugin install gh:agent-of-empires/plugin-github`, review the capability prompt, then `aoe plugin list`. Remove with `aoe plugin uninstall agent-of-empires.github`. Keep `updates.auto_update_plugins = false` and consider adding it to MANAGED so it cannot drift.

---

## Not verified

- What `std::env::current_exe()` returns for a Homebrew-symlinked aoe on macOS (symlink vs Cellar path), i.e. which path an auto-started daemon is recorded under.
- Whether host config writes (`write_file` in src/hooks/config_io.rs) are atomic.
- claude-swap's handling of `~/.claude.json`, and current Claude Code behaviour on trust (upstream tested 2.1.251).
- Whether sounds play while attached to a session from the TUI (depends on whether the home TUI keeps polling while attached).
- Why the live config has `acp.auto_stop_idle_secs = 0` when the code default is 3600 in both 1.14.0 and 1.26.0.
- Any behaviour on macOS 27 specifically; nothing in the code read is version-gated, but nothing was run.
- No aoe binary was executed; every behavioural statement is from reading source and docs at the tag.
