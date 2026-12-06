# agent-of-empires v1.14.0 / v1.16.0 -> v1.26.0: config, migrations, defaults, theme, hooks

Sources: shallow clones at the exact tags.

- v1.14.0 = 07a450c46531ac74a9f7956c27ea99b601596a4f -> /private/tmp/claude-501/s/699181641536/scratchpad/src/aoe-v1.14.0
- v1.26.0 = 3ff3a297583df1ec7b44ff73dacfbef71bb05076 -> /private/tmp/claude-501/s/699181641536/scratchpad/src/aoe-v1.26.0
- v1.16.0 was not cloned; only src/migrations/mod.rs was read through `gh api ...contents/src/migrations/mod.rs?ref=v1.16.0`.
- PR bodies actually read with `gh pr view`: #3410, #4122, #4152, #4778, #4921, #5283, #5882. Every other PR number below was only located in CHANGELOG.md at v1.26.0 and then verified in code, not by reading the PR.
  Paths below are relative to the clone of the named tag ("26:" = v1.26.0, "14:" = v1.14.0).
  Nothing was run from the clones. No brew, tmux, rex command was run. The repository was not edited.

Machine state read (Intel Mac, this machine):

- brew: `aoe 1.14.0`. App dir: ~/.config/agent-of-empires (exists); ~/.agent-of-empires does not exist.
- ~/.config/agent-of-empires/.schema_version = 23 (= CURRENT_VERSION of v1.14.0, 14:src/migrations/mod.rs:40).
- state.toml: has_acknowledged_agent_hooks = true, has_responded_to_telemetry = true, last_seen_version = "1.14.0".
- config.toml: [telemetry] enabled = true (already opted in on this machine).
- profiles/: main, qa-dot214. themes/: catppuccin-mocha.toml, custom-tokyo-night-storm.toml.
- An `aoe` TUI process and aoe-launched tmux sessions were running at the time of reading (pgrep). No `aoe serve` process was seen.

## 0. Findings that change a decision

1. `session.trash_retention_days` is GONE in v1.26.0; replaced by `session.trash_retention_minutes` (u32, default 30*24*60 = 43200). 26:src/session/config/mod.rs:1705, :2421-2423. Migration v034 converts once (10 days -> 14400) and removes the days key (26:src/migrations/v034_trash_retention_minutes.rs:25-61). Our MANAGED row `("session","trash_retention_days") = 10` would re-add a key 1.26 does not know on every `chezmoi apply`: it is ignored (so a later loss of the minutes key silently means 30 days), reported as "Unrecognized keys ... were ignored" at every start, and dropped again the next time AoE saves config (see section 2).
2. The TUI is a Daemon client in v1.26.0 and refuses to open without one; `aoe` and `aoe add` auto-start a detached local daemon (26:src/tui/mod.rs:296-345, 26:src/acp/client/daemon_manager.rs:102-110, 26:docs/quick-start.md:40-41, 26:docs/adr/0004-cli-writes-through-the-daemon.md). Opt-out is `--no-autostart` / `AOE_NO_AUTOSTART=1`, and then the TUI refuses to open. There is no config key for it (none found in the Config struct).
3. status_hooks commands are now run by the Daemon, not by the TUI (26:src/server/runtime.rs:354-410; 14 ran them from 14:src/tui/home/mod.rs:3109 and 14:src/tui/attached_status_hooks.rs:136). They fire with no TUI open. Env vars and names are unchanged.
4. Every AoE hook command string for Claude changed. All 10 commands hardcoded in dot_claude/modify_settings.json.tmpl (lines 250-335) differ from what v1.26.0 emits. 1.26 recognises ours as AoE-owned (trailer `0 # aoe-hooks`), removes them and writes its own on the next host session launch (26:src/hooks/json_settings.rs:85-139). The next `chezmoi apply` would put the 1.14 strings back: a rewrite ping-pong unless the template is updated.
5. Upgrade is one-way for the work Mac's version, and silently unsafe for the Intel Mac's: v1.16.0 refuses a newer schema ("refusing to downgrade", v1.16.0 src/migrations/mod.rs:272-274 via gh api); v1.14.0 does NOT refuse, it treats `current >= CURRENT_VERSION` as nothing to do and keeps running on a schema-63 app dir (14:src/migrations/mod.rs run_migrations, `if current >= CURRENT_VERSION { return Ok(()) }`).
6. Migration is refused while a daemon runs or its identity is ambiguous (26:src/migrations/mod.rs:403-407, :477-497). An interactive terminal is offered "Restart the daemon now? [y/N]" (26:src/cli/migrate.rs:36-49, :55-72).
7. v026 rewrites `acp.default_agent = "aoe-agent"` (present in the live file) to `"claude-code"`; v061 removes `sandbox.default_image` when it equals the old default (present in the live file); v025 does nothing here (confirm_delete already true).
8. Telemetry is off by default, but this machine's config already has `[telemetry] enabled = true`; 1.26 sends more under that same flag (section 4).

## 1. Config keys: v1.14.0 vs v1.26.0

Method: field-by-field comparison of the serde structs (26:src/session/config/mod.rs, 26:src/sound/config.rs, 26:src/status_hooks.rs, 26:src/session/config/repo_config/hooks.rs against 14:src/session/config.rs, 14:src/sound/config.rs, 14:src/status_hooks.rs, 14:src/session/repo_config.rs), plus a diff of every `fn default_*` body. Name, Rust type and serde attributes were compared; runtime semantics were only checked where stated.

### Managed keys (MANAGED list in modify_private_config.toml)

| key                                                    | v1.26.0                                                                                                                                                                                                                                                                                                                                                       | evidence                                                               |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| theme.name                                             | same (String, default "")                                                                                                                                                                                                                                                                                                                                     | 26:mod.rs:3033 / 14:config.rs:1819                                     |
| theme.color_mode                                       | same; enum truecolor / palette                                                                                                                                                                                                                                                                                                                                | 26:mod.rs:3007-3018, :3044                                             |
| session.default_tool                                   | same (Option<String>)                                                                                                                                                                                                                                                                                                                                         | 26:mod.rs:1143                                                         |
| session.agent_status_hooks                             | same (bool, default true). New gate: host hook install is skipped until `has_acknowledged_agent_hooks` (state.toml) is true; already true here                                                                                                                                                                                                                | 26:mod.rs:1342; 26:src/session/instance/hooks.rs:650-660, :962-967     |
| session.confirm_delete                                 | same name/type; serde default changed false -> true                                                                                                                                                                                                                                                                                                           | 14:config.rs:1095 `#[serde(default)]` -> 26:mod.rs:1688 `default_true` |
| session.trash_retention_days                           | REMOVED. Replaced by session.trash_retention_minutes (u32, default 43200)                                                                                                                                                                                                                                                                                     | 14:config.rs:1111; 26:mod.rs:1705, :2421                               |
| acp.rate_limit_auto_resume                             | same (bool, default false)                                                                                                                                                                                                                                                                                                                                    | 26:mod.rs:663                                                          |
| worktree.init_submodules                               | same (bool, default true)                                                                                                                                                                                                                                                                                                                                     | 26:mod.rs:3299                                                         |
| tmux.status_bar / clipboard / mouse                    | same; enum auto / enabled / disabled, default auto. Only labels and summaries changed                                                                                                                                                                                                                                                                         | 26:mod.rs:3809-3814, :3827, :3838, :3852                               |
| updates.update_check_mode                              | same; enum auto / notify / off, default notify                                                                                                                                                                                                                                                                                                                | 26:mod.rs:3083-3091, :3126                                             |
| sound.enabled                                          | same (bool, default false). Now a master switch next to new per-target keys that default true: server_enabled, browser_enabled, server_{start,running,waiting,idle,error}_enabled, browser_{approval,waiting,idle,error}_enabled, browser_scope; `volume` split into server_volume / browser_volume (v050). Server playback needs `enabled && server_enabled` | 26:src/sound/config.rs:21-154; 26:src/sound/mod.rs:33                  |
| status_hooks.enabled / on_waiting / on_idle / on_error | same (bool; Option<String>)                                                                                                                                                                                                                                                                                                                                   | 26:src/status_hooks.rs:45-105                                          |
| sandbox.environment                                    | same (Vec<String>, string_or_vec); default list unchanged (TERM, COLORTERM, FORCE_COLOR, NO_COLOR)                                                                                                                                                                                                                                                            | 26:mod.rs:3413; 26:src/session/environment.rs:23-24                    |
| tools.<name>.command / hotkey                          | same (ToolSessionConfig: command String, hotkey Option<String>, background bool)                                                                                                                                                                                                                                                                              | 26:mod.rs:242-255                                                      |

### Keys in the live file that are not managed

All 80-odd keys in the live file were checked. Same name, type and serde default in v1.26.0, except:

- `session.trash_retention_days`: removed (above).
- `sandbox.default_image`: String with default -> Option<String> default None (26:mod.rs:3379). v061 deletes the key from the global file when it is exactly "ghcr.io/agent-of-empires/aoe-sandbox:latest", which is the live value (26:src/migrations/v061_unpin_default_sandbox_image.rs:15, :35-57).
- `acp.default_agent`: default changed "aoe-agent" -> "claude-code" (26:mod.rs:777-781); v026 rewrites the live value (26:src/migrations/v026_repoint_acp_default_agent.rs:22-39).
- `acp.max_concurrent_workers` becomes global-only (v055); the key itself is unchanged.
  Not in the live file but removed upstream: `acp.offer_structured_in_new_session` (folded into acp.structured_view by v051), `session.show_session_colors` (dropped by v063), `sound.volume` (v050).
  Tables in the live file: [hooks], [host_hooks] (gains before_destroy), [logging], [logging.targets], [auth], [diff], [web] (gains mcp_enabled, auto_open_*), all still present in Config (26:mod.rs:20-125). New top-level tables: [systemd], [serve].

New keys with behaviour (all defaulted, none required): acp.structured_view, acp.rate_limit_failover(+_accounts), acp.notice_display, acp.wrap_tool_output; session.pre_trust_agent_folders, startup_recovery_wake, new_session_mode, agent_config_dir, agent_execution_as, inherit_host_environment, host_tab_title, show_shortcut_bar, show_activity_age, show_structured_badge, sidebar_position, narrow_layout, name_agent_session, scratch_smart_rename, session_id_poller_max_threads, preview_link_prefixes; worktree.workspace_by_default; sandbox.allow_image_pull, privileged, cap_add, cap_drop, security_opt, extra_run_args, shared_credential.

Limit of this check: defaults set only inside `impl Default` blocks were not diffed line by line, only the `fn default_*` helpers and the serde attributes.

## 2. Unknown or removed keys in v1.26.0

- No `deny_unknown_fields` on Config: an unknown key never fails the load (26:src/session/mod.rs:986-993).
- They are enumerated with `serde_ignored` (26:src/session/config/mod.rs:4472-4481) and shown as one line: `Unrecognized keys in global config (<path>) were ignored: a.b, c.d` (26:src/session/mod.rs:1052-1069).
- Where it shows: stderr for every CLI subcommand (26:src/main.rs:424-435) and a startup dialog in the TUI (26:src/tui/mod.rs:358-369).
- A parse failure is different: "Failed to load ... using defaults" (26:src/session/mod.rs:1058-1060).
- On rewrite: `update_config` loads into the struct, serialises the struct and atomically replaces config.toml (26:src/session/config/mod.rs:4533-4564). Unknown keys, comments and formatting do not survive any AoE-side config save. Same mechanism in v1.14.0 (14:src/session/config.rs:2844-2860).
- Migrations rewrite through `toml::Table` (26:src/migrations/config_file.rs:35-81): unknown keys survive a migration, comments and formatting do not.
  PR #3358 itself was not read; the behaviour above is from code.

## 3. Migrations, direction, app dir, backups, running daemon

CURRENT_VERSION: v1.14.0 = 23, v1.16.0 = 28, v1.26.0 = 63 (26:src/migrations/mod.rs:115). Intel Mac runs 24-63, work Mac runs 29-63. One line each, from the module doc comment of each file under 26:src/migrations/ (bodies read only for v025, v026, v030 (partly), v034, v047, v050, v051, v061, v063). [CFG] = rewrites config.toml (global and/or profiles). [FILES] = moves, creates, deletes or re-modes other files in the app dir.

- 24 backfill_detect_as: backfill `detect_as` on session rows. [FILES: sessions.json]
- 25 reenable_confirm_delete: global `session.confirm_delete = false` -> true. [CFG]
- 26 repoint_acp_default_agent: global `acp.default_agent = "aoe-agent"` -> "claude-code". [CFG]
- 27 isolate_sandbox_stores: move shared sandbox stores to private `sandbox-v2/<instance>`; originals retained under `.aoe-sandbox-recovery`; deferred per session. [FILES]
- 28 clear_archived_live_status: archived rows at running/waiting/starting -> idle. [FILES: sessions.json]
- 29 fold_pending_initial_turn: retypes a sessions.json field; takes a pre-migration backup. [FILES]
- 30 global_only_profile_settings: move the default profile's global-only overrides into the global config, drop them from other profiles. [CFG]
- 31 conversation_provenance: existing ids keep unknown provenance. [FILES: session rows, not verified in body]
- 32 bound_capture_exclusions: retypes a sessions.json field; takes a backup. [FILES]
- 33 isolate_sandbox_content: publish private sandbox stores, retain ambiguous native stores. [FILES]
- 34 trash_retention_minutes: days -> minutes in every config.toml. [CFG]
- 35 custom_sort_order: no rewrite; version step only, so an older build refuses instead of defaulting.
- 36 session_creation_count: seed creation counter. [FILES: state, not verified in body]
- 37 trash_lifecycle_id: assign ids to existing trash lifecycles. [FILES]
- 38 prime_native_runtime, 39 prime_control_path, 40 worker_ownership, 41 pending_purge_owners: ownership records; 38/39/40 take backups. [FILES]
- 42, 43: reconcile 36/37 for installs past upstream. [FILES]
- 44 reconcile_serve_passphrase_policy: reconcile serve launch-policy records. [FILES]
- 45 runner_scope_ownership, 46 reconcile_runtime_lineages: ownership records; take backups. [FILES]
- 47 tool_retirements: creates the tool retirement journal in the app dir. [FILES]
- 48 terminal_handoffs. [FILES, body not read]
- 49 session_started_at: registers Instance.started_at; no rewrite of existing rows.
- 50 sound_volume_split: `[sound] volume` -> server_volume + browser_volume. [CFG]
- 51 structured_view: fold offer_structured_in_new_session / default_new_session_view into acp.structured_view; a file with neither key is left alone. [CFG]
- 52 runtime_filter_acp_target, 53 runtime_filter_reset: rename targets in, then delete, the persisted `runtime_filter` file (this machine has one). [FILES]
- 54 retained_history_identity. [FILES: ACP history, body not read]
- 55 global_max_concurrent_workers: move `acp.max_concurrent_workers` from the served/default profile to global, drop the others. [CFG]
- 56, 57: register launch executable fields; no rewrite of existing rows.
- 58 account_limits_window_shape: drops an outdated table in the event DB. [FILES]
- 59 owner_only_event_logs: chmod event logs, WAL/SHM and backups to owner-only (acp_events.db and plugin_events.db are 0644 here). [FILES]
- 60 terminal_handoff_outcome: takes a backup. [FILES]
- 61 unpin_default_sandbox_image: drop the old default image from global, set "" in profiles. [CFG]
- 62 plugin_staging_evidence. [FILES, body not read]
- 63 retire_color_labels: drop `color` from session rows, `session.show_session_colors` from every config.toml, repo-appearance from state.toml. [CFG] [FILES]

Config rewrites that actually change this machine's global file: 26 (default_agent), 34 (trash days -> 14400 minutes), 61 (default_image removed). Whether 30 and 55 move anything depends on profiles/main/config.toml and profiles/qa-dot214/config.toml, which were not read.

Direction:

- v1.26.0 refuses a schema newer than its own (26:src/migrations/mod.rs:349-357).
- v1.16.0 has the same refusal (line 272-274 at that tag).
- v1.14.0 has no refusal. A 1.14 binary started after the upgrade keeps running against migrated data and, on any settings save, rewrites config.toml from its own struct (drops trash_retention_minutes and every other 1.26-only key; 14:config.rs:2844-2860). Its handling of migrated sessions.json rows was not verified; PR #4152 says a build predating a retyped shape "moves each to a quarantine file and rewrites the registry from the survivors on its next save".

App dir on macOS (26:src/session/mod.rs:323-358): first match wins: XDG dir exists -> XDG dir; legacy `~/.agent-of-empires` exists -> legacy; `$XDG_CONFIG_HOME` set -> XDG; else legacy. Here `~/.config/agent-of-empires` exists, so it is the app dir. The schema version is read only from that dir (26:src/migrations/mod.rs:570-577).

Backups (#4152, PR read): there is no whole-app-dir or config.toml backup. `backup_before_migration` writes `<file>.pre-migration-<stamp>` beside the file for specific data files only, callers: v029, v032, v038, v039, v040, v045, v046, v060, legacy_scope_recovery, purge_owners (26:src/session/storage.rs:3980-4087; `rg backup_before_migration`). The ring keeps 3 (BACKUPS_TO_KEEP, storage.rs:3980). v029 and v032 log and continue if the backup fails. config.toml and state.toml get no backup from any migration read.

Running sessions / daemon during upgrade:

- Migrations run at the start of every command and of the TUI (26:src/main.rs:417-418, :494-510; 26:src/tui/mod.rs:315-321). They take the daemon lifecycle transaction and serve.lock first; a live daemon, a daemon that is starting, or an ambiguous daemon identity returns `DaemonBlocksMigration`: "...; schema migration refused. Run `aoe serve --restart` with the new binary, or stop the daemon through its manager" (26:src/migrations/mod.rs:403-407, :464-497).
- Interactive terminal + managed daemon + autostart not disabled: prompt "Restart the daemon now? [y/N]", then restart and retry (#5067; 26:src/cli/migrate.rs:14-87).
- Explicit `aoe migrate` refuses outright while a daemon runs: "aoe serve daemon is running (PID n); stop it with `aoe serve --stop` before running aoe migrate" (#4616; 26:src/cli/migrate.rs:203-212).
- tmux sessions: ADR 0004 states "Workers and tmux sessions outlive" a daemon stop. What 1.26 does on first start with tmux sessions created by 1.14 (adoption, hook env such as AOE_HOOK_BIN missing in those panes) was NOT verified end to end. One certain consequence: panes launched by 1.14 have no `AOE_HOOK_BIN`, so the 1.26 session-id hook exits 0 without publishing for them (26:src/hooks/command.rs:220-228).
- Whether a v1.14.0 TUI left running blocks the 1.26 migration: not verified (1.14 holds none of the 1.26 lifecycle locks as far as read; not confirmed).

## 4. Behaviour-changing defaults (terminal/tmux sessions with Claude Code)

- acp.structured_view (#4828, #5424): enum auto / off / terminal / structured, default `auto` (26:mod.rs:2213-2233, :445-452). Setting summary: "Auto preselects Structured view for new Sessions in the Web dashboard and Terminal view in the terminal app." `starts_structured()` is true only for `structured` (mod.rs:2230-2232); the TUI test table has (Auto, offered=true, starts_structured=false) (26:src/tui/dialogs/new_session/tests.rs:915-918). So TUI new sessions still default to terminal view; the structured option is offered. `off` hides it. v051 leaves a file with neither legacy key alone, so this machine gets `auto`.
- acp.default_agent: default "claude-code"; "aoe-agent" is not packaged (26:mod.rs:453-463, :777). Only used for structured sessions.
- session.pre_trust_agent_folders (#3589, #3599): default false (26:mod.rs:1154-1170, :2336). Sandboxed sessions always pre-trust in their staged config; host sessions only with the key on, and then AoE writes `projects.<path>.hasTrustDialogAccepted = true` into the real `~/.claude.json` (or `<agent_config_dir or $CLAUDE_CONFIG_DIR>/.claude.json`), 26:src/session/instance/hooks.rs:745-781, 26:src/hooks/trust.rs:159-182. The doc comment warns that trust also activates the repo's own .claude/settings.json hooks.
- startup recovery wake (#4921, PR read): `session.startup_recovery_wake` default false (26:mod.rs:1773-1782, :2376). The Daemon's automatic startup recovery still "restores missing panes and resumes conversations"; only the wake message is gated (26:src/server/api/sessions/lifecycle.rs:3125). Which sessions qualify for automatic recovery was not traced.
- daemon autostart (#4778, #5283, both PRs read): any CLI command that needs the daemon and the TUI start one when none answers; one stderr line `Started aoe daemon (pid N)`. ADR 0004: detached, shared, Unix socket only, no idle exit; Web dashboard and Tunnel follow their persisted settings, off by default. #5283: automatic start "follows global service settings, not profile overrides"; "MCP opt-in enables loopback TCP with token authentication". `aoe serve --stop` only lasts until the next client call. Which exact config keys count as "service settings" was not traced in code.
- telemetry (#5882, PR read; 26:docs/telemetry.md; 26:mod.rs:3175-3195): opt-in, default false, key `[telemetry] enabled`; `DO_NOT_TRACK=1|true|yes` overrides; CLI `aoe telemetry status|enable|disable|reset-id`. Endpoint https://telemetry.agent-of-empires.com/v1/ingest (26:src/telemetry/mod.rs:32), override `AOE_TELEMETRY_ENDPOINT`. Sent: process_start (surface, version, OS, arch, schema version, update status), cli_usage (daily count map of subcommand names), usage_snapshot from the daemon on start, shutdown and about every 4 h (session counts by status / substrate / agent / model family, feature flags, layout prefs, feature-use counts, auth and exposure enums, plugin census). Never sent per the doc: prompts, paths, titles, branches, command lines, raw model strings, hostnames, usernames. Install id is a random UUID in `<app_dir>/telemetry.json`. This machine is already opted in.
- account failover (#5451): opt-in. `acp.rate_limit_failover` default false, `acp.rate_limit_failover_accounts` default [] (26:mod.rs:664-688, :768-769). Accounts are tool names declared under `[session.agent_config_dir]` (tool -> config dir); only names running the same built-in agent are used. Applies to host structured sessions only.
- switch-account (#5449): explicit commands only. `aoe acp switch-account <session> <tool>` (structured sessions; refuses otherwise, 26:src/cli/acp.rs:220-234, :1294-1311) and `aoe session restart --tool <tool>` (26:src/cli/session.rs:235-240). Accounts are again `[session.agent_config_dir]` entries. Nothing happens without those entries.
- CLAUDE_CONFIG_DIR (#4122, PR read): regression introduced in 1.17.0 (host Claude sessions were told to use ~/.claude, which made Claude show first-run setup and forget MCP servers and trusted folders), fixed in 1.17.1: AoE leaves it alone for the default store; custom folders, profiles and sandboxes still get it. In 1.26 the launch command contains `unset CLAUDE_CONFIG_DIR` exactly when the routed store is the implicit default (test at 26:src/session/instance/launch_command.rs:3286-3337). 1.26.0 contains the fix; 1.17.0 alone is the affected release.
- per-profile Claude config dir (#3410, PR read, merged 2026-08-17, so after 1.14.0): host-side reads of Claude state now resolve the profile's `CLAUDE_CONFIG_DIR` instead of AoE's own environment; fixes "Session ID ... is already in use" for profiles pinned to a non-default dir. Hook install follows the routed store too (26:src/session/instance/hooks.rs:614-635).
- New gate, not asked but relevant: host hook installation needs the one-time approval `has_acknowledged_agent_hooks` (`aoe hooks approve` / TUI dialog; 26:docs/guides/configuration.md:201-207). Already true here. With `agent_status_hooks = false` identity hooks are still installed (same doc, line 207; 26:src/agents.rs:1645-1659).

## 5. Theme

Deserializer: `pub struct Theme` with container `#[serde(default)]`, so NO role is required; an omitted role takes the value from the embedded `empire` builtin (26:src/tui/styles/themes.rs:43-131, :227-238). Exception: an omitted `unread` or `favorite` inherits the theme's own `accent` (26:src/tui/styles/mod.rs:153-171).

v1.26.0 roles (27 colours + 2 metadata), themes.rs line in brackets: background[48], border[50], terminal_border[52], selection[54], session_selection[56], title[60], text[62], dimmed[64], hint[66], running[70], waiting[72], fresh_idle[77], idle[79], unread[85], favorite[89], error[91], terminal_active[93], group[97], search[99], accent[101], diff_add[104], diff_delete[106], diff_modified[108], diff_header[110], help_key[113], branch[116], sandbox[118], appearance[124] (dark / light, optional), [syntax] shiki_theme[27, 130] (optional).

v1.14.0 roles (14:src/tui/styles/themes.rs:51-140): the same list without `favorite`. Added between the tags: `favorite` only (#4274). Removed: none.

Our catppuccin-mocha.toml against v1.26.0:

- missing in ours: `favorite` -> falls back to our `accent` (#89b4fa blue).
- unknown in ours: none (appearance and [syntax] shiki_theme are both accepted).
  Failure modes: a theme file that fails to parse logs a warning and the loader falls back to the builtin `zinc` ("Unknown theme '<name>', falling back to zinc", 26:src/tui/styles/mod.rs:135-151, :184-223). Builtins at v1.26.0: catppuccin-latte, deep-ocean, dracula, empire, phosphor, rose-pine, tokyo-night-storm, zinc. Still no builtin Catppuccin Mocha. Custom themes dir is `<app_dir>/themes` (mod.rs:69-71).
  Unknown keys in a theme file: not verified (no deny_unknown_fields seen on Theme, so presumably ignored; not confirmed by a test).

## 6. status_hooks

- Env vars exported, identical in both tags: AOE_SESSION_ID, AOE_SESSION_TITLE, AOE_PROJECT_PATH, AOE_PROFILE, AOE_TOOL, AOE_GROUP_PATH, AOE_OLD_STATUS, AOE_NEW_STATUS, AOE_STATUS_CHANGED_AT (26:src/status_hooks.rs:141-153; 14:src/status_hooks.rs:140-150). Plus GIT_TERMINAL_PROMPT=0, GIT_ASKPASS=true, SSH_ASKPASS=true.
- Run as `<user shell> -c <command>`, cwd = session project path, stdin, stdout and stderr all /dev/null (26:src/status_hooks.rs:375-395; same in 14 at :377-389). 30 s timeout, own process group (26: :346-372). 100 ms debounce (26: :17-20).
- Events: on_starting, on_running, on_waiting, on_idle, on_error, on_change. Same six in both tags; no new event. Unknown / Stopped / Deleting / Creating fire only on_change (26: :156-177).
- Who runs them: v1.26.0 the Daemon, on each published runtime snapshot, comparing every session row's status with the previous snapshot (26:src/server/runtime.rs:354-410). The loop has no filter on the session view, so structured (ACP) sessions fire them as well as terminal ones. The first snapshot does not replay existing statuses (26:docs/guides/configuration.md:167). The hooks run in the daemon's environment (PATH of whatever started the daemon), not the TUI's.
- v1.14.0 ran them from the TUI (14:src/tui/home/mod.rs:3109, 14:src/tui/attached_status_hooks.rs:136; doc comment "Run local commands when TUI sessions change status"). Whether 1.14 fired them for structured sessions: not verified.
- Config resolution: the session profile's effective global + profile settings, never repo config (configuration.md:199).
- Stopping the daemon cancels pending hooks and kills running hook groups (same line).

## 7. Claude Code hooks installed by AoE

Events (identical set in both tags; 26:src/agents.rs:454-482, 14:src/agents.rs:404-468):
SessionStart (identity only), PreToolUse (running; waiting when tool_name is AskUserQuestion), PostToolUse matcher "AskUserQuestion" (running), UserPromptSubmit (identity, then running), Stop (idle), StopFailure (idle), Notification matcher "permission_prompt|elicitation_dialog|agent_needs_input" (waiting), Notification matcher "idle_prompt|agent_completed" (idle), ElicitationResult (running).
Target file: `.claude/settings.json` under the resolved config dir (26:src/agents.rs:642-647).

Command strings, v1.14.0 (14:src/hooks/mod.rs, generators around :290-475), which is what our template hardcodes:

- identity: `sh -c '[ -n "$AOE_INSTANCE_ID" ] || exit 0; command -v aoe >/dev/null 2>&1 || exit 0; aoe __extract-session-id 2>/dev/null; exit 0 # aoe-hooks'`
- status: `sh -c 'unset IFS; set -f; umask 077; ... B=/tmp/aoe-hooks-<euid>; ... printf <status> > "$D/status" 2>/dev/null; exit 0 # aoe-hooks'`

Command strings, v1.26.0 (26:src/hooks/command.rs:84-98, :103-134, :143-172, :220-228; 26:src/hooks/json_settings.rs:18-29). Reconstructed by hand from the format strings for euid 501, not produced by running the binary:

- identity (SessionStart, UserPromptSubmit):
  `sh -c '[ -n "$AOE_INSTANCE_ID" ] || exit 0; [ -n "$AOE_HOOK_BIN" ] || exit 0; [ -x "$AOE_HOOK_BIN" ] || exit 0; "$AOE_HOOK_BIN" __extract-session-id --field session-id --agent claude 2>/dev/null; exit 0 # aoe-hooks'`
  It calls the pinned binary in `$AOE_HOOK_BIN` (exported in the launch line, 26:src/session/instance/hooks.rs:34) instead of `aoe` on PATH, and passes `--field` and `--agent`.
- status (all Claude status events): same preamble and directory checks as 1.14, then for Claude (`bound = publisher == "claude"`, json_settings.rs:25) it always reads stdin and adds a session-binding guard before the write:
  `... [ "$3" = "$ME" ] || exit 0; IN=$(cat 2>/dev/null); SID=; L=session_id; [ -z "${AOE_SESSION_SOURCE:-}" ] || L="session_id.$AOE_SESSION_SOURCE"; case "$L" in *[!0-9a-z._-]*) ;; *) { read SID < "$D/$L"; } 2>/dev/null ;; esac; case "$SID" in ""|-*|*[!0-9a-zA-Z._-]*) ;; *) [ "${#SID}" -gt 256 ] || case "$IN" in *\"session_id\":\"$SID\"*) ;; *) exit 0 ;; esac ;; esac; printf <status> > "$D/status" 2>/dev/null; exit 0 # aoe-hooks'`
  Purpose per the doc comment (#5439 in CHANGELOG): drop status events that come from another Claude conversation sharing the pane's AOE_* env.
  Full reconstructed strings: /private/tmp/claude-501/s/699181641536/scratchpad/facts/_hooks26.txt

Comparison with dot_claude/modify_settings.json.tmpl (lines 250, 260, 269, 280, 291, 301, 311, 321, 331, 335; `{{ .chezmoi.uid }}` rendered as 501): same 9 event groups, same matchers, same order of the two UserPromptSubmit commands; 0 of 10 command strings equal the v1.26.0 output. The 8 status commands lack `IN=$(cat ...)` + the binding guard (line 291 has the stdin read but not the guard); the 2 identity commands use `command -v aoe` / bare `aoe __extract-session-id`.

Would 1.26 rewrite the file? Yes.

- `install_hooks` drops every matcher group whose hooks are all AoE's, appends the current groups, and writes when the JSON differs (26:src/hooks/json_settings.rs:59-67, :83-139). Ours are recognised as AoE's: `is_aoe_hook_command` matches the trailing `0 # aoe-hooks` (26:src/hooks/command.rs:20-32), the same rule the template's AOE_TRAILER mirrors (template lines 547-551).
- It runs on host session launch when the agent needs hooks and the approval flag is set (26:src/session/instance/hooks.rs:637-681). It is not a schema migration in the 24-63 range (v015/v017 are older).
- The write is `serde_json::to_string_pretty` of the whole settings object (json_settings.rs:132-135). Key order of the rewritten file was not verified.
- After that, `chezmoi apply` would replace the AoE-owned groups with the template's 1.14 strings again (template lines 561-578), and the next launch rewrites them back.
  If the 1.14 strings stay in place under 1.26: the status commands still work but without the foreign-conversation guard; the identity command still parses (`--field` defaults to session-id, `--agent` optional: 26:src/cli/extract_session_id.rs:11-18) but runs whichever `aoe` is first on PATH instead of the pinned binary. That state only lasts until the next launch rewrites it.

## Not verified

- PRs #3358, #3589, #3599, #4189, #4274, #4616, #4828, #4924, #5067, #5424, #5449, #5451: not read; claims rest on code at the tag.
- Bodies of migrations 24, 27-29, 31-33, 36-46, 48, 49, 52-60, 62: only the module doc comment was read.
- profiles/*/config.toml on this machine, and anything on the work Mac (v1.16.0): not read.
- How v1.26.0 adopts tmux sessions created by v1.14.0, and which sessions automatic startup recovery restarts.
- Whether a still-running v1.14.0 TUI blocks or corrupts the first 1.26 start.
- Which config keys the autostarted daemon treats as "service settings" (#5283).
- Unknown keys inside a theme file.
- Defaults that live only in `impl Default` blocks.
