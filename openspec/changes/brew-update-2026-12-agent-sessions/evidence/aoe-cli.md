# aoe CLI contract: v1.14.0 -> v1.26.0

Sources: shallow clones at the exact tags, /private/tmp/claude-501/s/699181641536/scratchpad/src/aoe-v1.14.0 and /private/tmp/claude-501/s/699181641536/scratchpad/src/aoe-v1.26.0 (repo agent-of-empires/agent-of-empires). "v14:" / "v26:" prefixes below mean path:line at that tag. PRs were read through `gh api` (title + merge date for all; body read for #3311 and issue #6343). Installed today: `brew list --versions aoe` -> 1.14.0. Note: v1.27.0 was published 2026-12-05 (gh releases list); it was NOT reviewed here.

## 0. Decision-changing facts first

1. Every invocation our programs make still parses in 1.26, and every stdout field/line they read still exists with the same name. No caller change is mandatory for argv compatibility.
2. Three of our reads are now daemon-only: `list`, `session show`, `group list` (v26: src/cli/runtime_read/mod.rs:56-77). `add` and `remove` are daemon writes (v26: src/cli/add.rs:312, src/cli/remove.rs:60). With no daemon, the CLI auto-starts one (detached via setsid, v26: src/cli/serve.rs:2114-2122) and prints `Started aoe daemon (pid N)` on stderr (v26: src/acp/client/daemon_manager.rs:96-100). "Local storage is never used as a fallback" (v26: src/cli/runtime_read/mod.rs:216-220).
3. First run after the upgrade is the risky moment: (a) non-add commands run schema migrations in the CLI process (v26: src/main.rs:417-418); (b) if an old 1.14 `aoe serve` daemon is still alive, migrations are refused with `...; schema migration refused. Run `aoe serve --restart` with the new binary, or stop the daemon through its manager` (v26: src/migrations/mod.rs:405-407, 478-496) and `add` fails with the PredatesTransport skew error (v26: src/cli/serve.rs:1823-1829, src/daemon/mod.rs:152-154). Exit 1 in both cases. The #5067 restart offer is only made when stdin AND stderr are TTYs (v26: src/main.rs:506; src/cli/migrate.rs:55-78), so scripts never block on it; they just fail.
4. ghd-aoe.ts kills the whole process group with SIGKILL at 30 s (ghd-aoe.ts:8, 245-256). The lifecycle transaction lock alone waits up to 60 s (v26: src/daemon/lifecycle.rs:80-96). A first post-upgrade `aoe profile default` (ghd-aoe.ts:432) that has to migrate, or a call queued behind another process's daemon start, can be killed mid-work. Mitigation outside the scripts: run one aoe command by hand (or `aoe migrate` / `aoe serve --restart`) right after the upgrade.
5. `aoe add` on a duplicate (same title + same project path, trailing slashes ignored) now exits 1 instead of exiting 0 with no ID line (#3311, merged 2026-08-10; v14: src/cli/add.rs:590-603, 1049-1084; v26: src/server/session_spawn.rs:467-468, src/session/instance/tmux_session.rs:55-78). Message: `Session already exists with same title and path: <title>\nTip: use a different title or remove the existing session first`.
6. `aoe add -p <unknown>` no longer mints the profile: `Profile '<p>' does not exist`, exit 1 (v26: src/cli/send.rs:63-78; #3681 merged 2026-09-08). Reads already refused unknown profiles in 1.14 (v14: src/session/storage.rs:431-434).
7. `aoe add` without view flags creates a terminal (tmux) session in 1.26: `view` is Structured only with `--structured-view` or `--agent` (v26: src/cli/add.rs:441-445; flag doc at 173-179 says "`aoe add` defaults to the terminal"). Our callers need no extra flag. #5424/#4025 (default view setting) do not change the CLI path at this tag.
8. `list --json` gains `state` (`live|archived|trashed`) in 1.26; 1.14 has no such field (v14: src/cli/list.rs:25-41; v26: src/cli/list.rs:62-91). ghd-aoe.ts reviveSession (792-832) is therefore dead code on 1.14 and becomes live on 1.26. The fixture already emits `state` (tests/fixtures/ghd-aoe-cli.ts:154).
9. aoe documents no minimum tmux (v26: docs/installation.md:3, README.md:73; issue #6343 says "No minimum tmux is declared"). Code gates: pipe-pane output channel needs >= 3.4, input over the pipe needs >= 3.8 (v26: src/tmux/vt.rs:1797-1849). So tmux 3.8 switches aoe 1.26 onto a code path that 3.7b never runs. aoe 1.26 does not parse tmux layout strings at all.

## 1. Invocations made by our programs

### dot_local/lib/ghd-aoe.ts (profile is a global flag BEFORE the subcommand, ghd-aoe.ts:507-509)

| #                                                                                                                                                   | argv                                                                                                                         | reads                                                            | failure handling                                                                 | lines     |
| --------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- | -------------------------------------------------------------------------------- | --------- |
| G1                                                                                                                                                  | `aoe profile default`                                                                                                        | stdout regex `/Default profile:\s*(.+?)\s*$/m`                   | exit != 0 -> throw                                                               | 432-440   |
| G2                                                                                                                                                  | `aoe --profile P list --json`                                                                                                | array of {id,title,path,group?,state?}                           | exit != 0 / bad JSON / not array -> throw                                        | 516-523   |
| G3                                                                                                                                                  | `aoe --profile P group list --json`                                                                                          | array; `path`; recurses `children` only into objects with `path` | same                                                                             | 531-547   |
| G4                                                                                                                                                  | `aoe --profile P session restore                                                                                             | unarchive ID`                                                    | exit code only, then G2 and `state` must be `live` (or `archived` after restore) | throw     | 801-831 |
| G5                                                                                                                                                  | `aoe --profile P add <worktree> --title T --group G --tool claude --cmd-override <shim> [--extra-args "/review-team <ref>"]` | exit code only; id is recovered from G2 by path+title+group      | throw                                                                            | 870-903   |
| G6                                                                                                                                                  | `aoe --profile P session show ID --json`                                                                                     | `agent_session_id` (string or absent)                            | throw                                                                            | 923-928   |
| G7                                                                                                                                                  | `aoe --profile P ps --json`                                                                                                  | array; `row.session`                                             | throw                                                                            | 936-945   |
| G8                                                                                                                                                  | `aoe --profile P session start ID`                                                                                           | exit code only                                                   | throw                                                                            | 1005-1010 |
| All run with stdin ignored, stdout/stderr piped, 30 s timeout with process-group SIGKILL (ghd-aoe.ts:207-258). No error string from aoe is matched. |

### plugins/autonomous/src/sessions/aoe.ts (profile AFTER the leaf subcommand, aoe.ts:63-65; omitted when null)

| #                                                                                                                                                       | argv                                                                                                                               | reads                                                                                         | failure handling                                        | lines              |
| ------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- | ------------------------------------------------------- | ------------------ |
| A1                                                                                                                                                      | `aoe add [--profile P] <path> --title T --group G --tool X [--cmd-override B] --trust-hooks --extra-args "<args> '<instruction>'"` | stdout `/^\s*ID:\s*([0-9a-f]{16})\s*$/m`                                                      | no match -> "aoe add: no ID line in output"             | 21, 116-147        |
| A2                                                                                                                                                      | `aoe session show [--profile P] ID --json`                                                                                         | `status` (string, required), `agent_session_id` (string/null/absent)                          | error text containing `Session not found` -> state gone | 23, 71-79, 149-161 |
| A3                                                                                                                                                      | `aoe list [--profile P] --json`                                                                                                    | array of {id,title,path} all required strings                                                 | error                                                   | 81-90, 190-195     |
| A4                                                                                                                                                      | `aoe session capture [--profile P] ID -n N --strip-ansi`                                                                           | raw stdout                                                                                    | error                                                   | 209-221            |
| A5                                                                                                                                                      | `aoe session start [--profile P] ID`                                                                                               | exit code                                                                                     | error                                                   | 226-227            |
| A6                                                                                                                                                      | `aoe group list [--profile P] --json`                                                                                              | array; `path` required; `children` entries must be OBJECTS (aoe.ts:92-100, validate.ts:10-15) | error                                                   | 230-236            |
| A7                                                                                                                                                      | `aoe remove [--profile P] ID --purge`                                                                                              | exit code                                                                                     | error                                                   | 240                |
| Status words mapped: running, starting, creating, idle, unknown, waiting, stopped, error, deleting (aoe.ts:32-42). exec.ts stdin/timeout wiring (grep): |

```
20:// How long after its own timeout execFile gets to report the kill before the watchdog
28:    timeoutMs: number,
37:    // Only the timeout sets `killed` (a maxBuffer overflow kills the child too, but its error
38:    // carries its own code and message); the timeout's message is just "Command failed".
40:        return { ok: false, error: `${command} timed out after ${timeoutMs / 1000} s` };
57:    timeoutMs = CLI_TIMEOUT_MS,
63:            // never calls back, and its own timeout cannot help: it only signals the child and
74:                    error: `${command} timed out after ${timeoutMs / 1000} s (exit never reported)`,
76:            }, timeoutMs + WATCHDOG_GRACE_MS);
80:                { timeout: timeoutMs, maxBuffer: MAX_BUFFER, cwd: options.cwd },
83:                    resolve(toExecResult(command, timeoutMs, error, stdout, stderr, options));
88:            child.stdin?.on("error", () => {});
89:            // Ended even without input: a child that reads stdin gets end of input instead of
90:            // waiting on an open pipe until the timeout.
91:            child.stdin?.end(input);
```

## 2. Per-invocation comparison

**Global `-p/--profile`**: still `global = true` (v26: src/cli/definition.rs:58-59), so both placements work. 1.14 bound the env var in clap (`env = "AGENT_OF_EMPIRES_PROFILE"`, v14 definition.rs, diff line); 1.26 reads it separately and explicit `-p` wins (v26: src/main.rs:128-140, definition.rs:51-57). New globals: `--daemon-url`, `--no-autostart` / `AOE_NO_AUTOSTART` (v26: definition.rs:61-81).

**G1 `profile default`**: unchanged text `Default profile: <name>` (v14: src/cli/profile.rs:135-141; v26: src/cli/profile.rs:120-126). Still local, no daemon (not in runtime_read classify; v26 mod.rs:69-71 covers only `profile list`/bare `profile`). It does pass through startup migrations (v26: src/main.rs:417-418).

**G2/A3 `list --json`**: daemon read in 1.26. Fields kept: id, title, path, group, tool, command (omitted when empty), profile, created_at, workspace_repos, worktree. Added: state, trashed_at, archived_at, ignored_at, snoozed_until, pinned_at, parent_session_id, systemd_unit (v26: src/cli/list.rs:62-91; #3361, #3489). New flag `--state live|trashed|all`, default `all` (v26: list.rs:50-55), so trashed and archived rows are still listed. Behaviour fix: 1.14 printed the text `No sessions found in profile 'P'.` even with `--json` for an empty profile (v14: list.rs:138-141), which both callers would reject as invalid JSON; 1.26 emits `[]` (v26: src/cli/runtime_read/render.rs:244-251). `created_at` type changed from chrono DateTime to crate::time::Timestamp; serialized format not verified (neither caller reads it).

**G3/A6 `group list --json`**: daemon read. Shape identical: `{name, path, session_count, children: string[]}` (v14: src/cli/group.rs:86-96; v26: render.rs:683-703, src/server/runtime_ws.rs:886-890). `children` are names (strings), not objects, in both versions. ghd-aoe skips them harmlessly; aoe.ts collectGroups would throw `must be an object` if a group ever had a non-empty `children`. In 1.14 the listed groups are clones whose children look never populated (v14: src/session/groups.rs:167-197, 227-233); whether 1.26's daemon populates them was not verified. Latent in both versions, not a regression I could prove.

**G6/A2 `session show --json`**: daemon read. Fields kept: id, title, path, group, tool, command, status, agent_session_id, parent_session_id, profile (v14: src/cli/session.rs:1573-1586). Added: state, trashed_at, archived_at, snoozed_until, pinned_at; `agent_session_id` is omitted when unset (v26: render.rs:452-493). Status is lowercase and the vocabulary is the same nine words (v14: src/session/instance.rs:42-64; v26: src/cli/runtime_read/dto.rs:311-330). Not found: stderr `Error: Session not found: <id>`, exit 1, preserved on purpose (v26: render.rs:632-637; v26 src/cli/mod.rs:178), so aoe.ts NOT_FOUND still matches. New failure: `daemon read: freshness_unavailable`, exit 4, when the daemon's status sampler is latched (v26: render.rs:441-443; src/server/runtime_ws.rs:350-379). 1.14 refreshed tmux status and self-healed the agent session id inside the CLI at show time (v14: session.rs:1566-1571); 1.26 reports what the daemon sampled. Staleness right after a local `session start` was not measured.

**New exit codes for the three reads**: 1 = user-state refusal (unknown profile, session not found, ambiguous prefix); 2 = refused before connecting (`ReadFailure::pre`); 4 = refused after connecting (`ReadFailure::post`) (v26: src/cli/runtime_read/mod.rs:151-168). stderr starts with `daemon read: <code>` for transport refusals (mod.rs:116-133). Unknown profile keeps `Error: Profile 'P' does not exist. Create it with: aoe profile create P`, exit 1 (render.rs:115-124).

**G5/A1 `add`**: all flags we pass still exist: positional path, `--title`, `--group`, `--tool`, `--cmd-override`, `--trust-hooks`, `--extra-args` (v26: src/cli/add.rs:27-171). Output still has `  ID:      <id>` (v14: add.rs:1107; v26: add.rs:492); ids are the first 16 hex chars of a UUID (v26: src/session/instance.rs:5628-5630). The trailing "Next steps:" block (v14: add.rs:1215-1218) became one line `Start with: aoe -p <profile> session start <id>` (v26: add.rs:577-582). Creation progress and hook output now go to stderr (v26: add.rs:742-757). Creation runs in the daemon with a random idempotency key per invocation and "never resubmitting" (v26: add.rs:392, 457, 711); the client waits up to 30 min (add.rs:699). If our 30 s timeout kills the client, the daemon may still finish the session; ghd-aoe's pending-recovery by title+path (ghd-aoe.ts:751-769) covers that, aoe.ts has findByPath for recovery.
Trust without `--trust-hooks` (ghd-aoe): stdin not a TTY -> no prompt, `trust=false` is sent and the session is created without the untrusted repo hooks (v26: add.rs:372-391; src/server/api/sessions/create.rs:713-736). 1.14 read EOF from the prompt and did the same ("Skipped ...", v14: add.rs:953-994). No blocking prompt in either.
Refusals new in 1.26 (all exit 1): `Daemon runtime unavailable or incompatible; run \`aoe serve --restart\``, `Daemon does not permit CLI creation`(read-only / CityHall),`Daemon does not support CLI creation`(v26: add.rs:318-329);`Path does not exist where the Daemon runs: <path>` (add.rs:823-830).

**G4 `session restore` / `session unarchive`**: both existed in 1.14 (v14: session.rs:88-92) and are still local storage writes in 1.26, not daemon-routed (v26: src/cli/session.rs:418-421, 431-446, 516-597). Restore errors: `No trashed session matching '<id>'`, `Session <t> is <reason>, so it was not restored`, `Cannot restore worktree: <reason>`. Measured on the Intel Mac on 2026-12-07: the first `list` or `session show` after a restore or unarchive still reports the old state, and the second, about 0.26 s later, is current (10 of 10 runs).

**G8/A5 `session start`**: still local: the CLI process itself creates the tmux session and merges the result into storage (v26: session.rs:743-790; v14 prints the same `✓ Started session: <title>`, session.rs:833). Structured sessions are refused (v26: session.rs:792-803). `session stop`/`restart` exist in both (v26: session.rs:20-26); not used by us; their routing was not read.

**A4 `session capture`**: flags `-n/--lines`, `--strip-ansi`, `--json` unchanged (v14: session.rs:236-251; v26: session.rs:303-318). Still local tmux capture; a session with no tmux session prints empty content and exits 0 (v26: session.rs:1648-1651, 1692-1694). New stderr note for structured sessions (1641-1646).

**G7 `ps --json`**: row keys unchanged: session (= full id), substrate, state, pid, age_secs, agent (v14: src/cli/ps.rs:277-284; v26: src/cli/ps.rs:263-283). Still a local probe, no daemon. Dead rows still hidden unless `--dead`. New: `--watch`, `--interval`, positional session for detail (v26: ps.rs:47-63; #4639). `aoe acp ps` existed in 1.14 (v14: src/cli/acp.rs:46, 172) and is now a hidden trap that prints `\`aoe acp ps\` has been removed. Use the unified runtime view` (v26: src/cli/acp.rs:54-58, 266, 847). Neither program calls it.

**A7 `remove --purge`**: flag unchanged (v14: src/cli/remove.rs:37-43; v26: remove.rs:44-55). Now a daemon write: resolves the profile and the session through the daemon, then purges (v26: remove.rs:59-103). New refusals: `Daemon runtime is not ready`; `<messages>: <title>; nothing changed` (remove.rs:68-71, 105-108). It lists sessions with `list_sessions(None)` (remove.rs:62); whether that default scope includes trashed rows was not verified, so purging an already trashed id is not verified.

## 3. Questions

**(a) No daemon / non-interactive / concurrent.** No daemon: reads retry after acquiring a local daemon (v26: runtime_read/mod.rs:243-256, 259-272); writes call require_daemon (daemon_manager.rs:63-77). With `--no-autostart`/`AOE_NO_AUTOSTART=1` they fail instead: `Local daemon autostart is disabled; start one with \`aoe serve --core-only --daemon\``(serve.rs:1838-1841). With`AOE_DAEMON_URL`set nothing is started and nothing falls back. Autostart failure text:`could not start a local aoe daemon: ...`(daemon_manager.rs:23-26). An unverifiable existing daemon:`Cannot verify the existing daemon; refusing local runtime startup`(serve.rs:1832-1834).
 Non-interactive: no prompt can block our calls. Prompts found on the paths we use are all TTY-gated: daemon restart offer (main.rs:506), repo trust (add.rs:374),`--interactive`title (add.rs:272-274).`aoe profile delete`does read stdin unconditionally (profile.rs:99-112); we do not call it.
 Concurrent: starts are serialized by`transaction.lock`(flock, 25 ms polling, 60 s deadline, then`Daemon lifecycle transaction timed out`; lifecycle.rs:80-96) plus `serve.lock` (`Another daemon or migration owns serve.lock`; serve.rs:1843). Only the spawning caller prints the pid line. Behaviour under real concurrency was read, not run.

**(b) Default view.** Terminal. See fact 7.

**(c) tmux versions.** No declared minimum or maximum (docs/installation.md:3; README.md:73). Comments assume 3.2+ for `-e` (v26: src/tmux/session.rs:378, 2932). Runtime gates on `tmux -V`: >= 3.4 arms the pipe-pane output channel, >= 3.8 also sends keystrokes over it; below 3.8 input stays on send-keys because "through 3.7a" a dead pane with a pipe kills the tmux server (v26: src/tmux/vt.rs:1797-1849). `[tmux] vt_live` defaults to true (v26: src/session/config/mod.rs:3976). "3.7b" parses as (3,7), so today's tmux stays on send-keys; 3.8 turns pipe input on.
Issues/PRs mentioning "tmux 3.8" (gh search, 24 hits): PRs #3792 "keep pipe-pane input off tmux that crashes on a dead pane" (merged), #5718 "stop pinning sends to a failed VT channel's dead pane" (merged), #6026 "fence VT rearm after native access revocation" (merged), #6395 "ci: retry and fail fast on the tmux 3.8 download" (merged 2026-12-01, after v1.26.0), #6474 "nightly arm64 and tmux version tests" (merged 2026-12-04, after v1.26.0), #6399 (open, bracketed paste), #6535 and #6319 (open, TUI live send); issues #6343 (open, CI covers one tmux version per OS), #5692/#5693/#5694 (closed, tmux pane state errors). None reports a tmux 3.8 layout/format incompatibility; only titles were read except #6343. v1.26.0's own tests.yml has no "3.8" string (grep), so tmux 3.8 was not in CI at this tag.
Layouts/formats: aoe does not read `#{window_layout}`, `#{pane_active}` or run `display-panes` (grep over src/tmux and src/cli/tmux.rs: no hits). Pane geometry comes from `display-message -p -F` with `#{window_width} #{window_height}` and `#{pane_id} #{pane_left} #{pane_top} #{pane_width} #{pane_height}` (v26: src/tmux/session.rs:1294-1337); cursor/mouse state from `#{mouse_any_flag} #{mouse_sgr_flag} #{mouse_all_flag}` etc. (session.rs:178; vt.rs:1129). The session `mouse` option is set, forced off, or unset per `[tmux]` config (v26: src/tmux/status_bar.rs:152-215), so a changed tmux default only matters in the "leave to user" setting. Whether tmux 3.8 changed any of these format variables is outside this report.

**(d) Features that could replace our code.**

- `aoe session wait <id> --until <status>... [--timeout ms]` (#4766; v26: session.rs:34-37, 196-208, 1487-1488, 1555-1613): polls locally every 1 s, prints the matched status, exit 0 / 124 on timeout / 1 when the session is not running; terminal sessions only. ghd-aoe.ts: no fit (it never waits). aoe.ts: no fit in the file; `observe` (149-161, 228) is single-shot and SessionManager has no wait method (manager.ts:37-45). It could back a new method, replacing a poll loop outside these two files.
- initial_prompt (#5594): CLI `--prompt/--prompt-file` is refused unless `--structured-view` or `--agent` is given (v26: add.rs:229-232, 276-278). No fit for our tmux sessions; the `--extra-args` instruction at aoe.ts:118,132-133 and ghd-aoe.ts:883-885 stays.
- `--skip-on-create` (#5645; v26: add.rs:160-163): no fit; optional addition next to `--trust-hooks` at aoe.ts:131 if a failing on_create hook should not roll the session back.
- `--generated-name` (#4436): requires `--worktree` and conflicts with `--title` (v26: add.rs:84-89). No fit.
- `--effort` (#4737): structured view only (v26: add.rs:203-207). No fit. ghd-aoe's own `--effort low` (ghd-aoe.ts:684-685) is a claude flag, unrelated.
- `--hook-env` (#4830): requires `--sandbox` (v26: add.rs:146-149, 290-292). No fit.
- `aoe ps --watch` / `aoe ps <session> --json` (#4639): no fit; ghd-aoe.ts:931-946 needs one snapshot of running ids, which plain `ps --json` still gives.
- /mcp server (#4680, #5462, #5753): tools list_sessions, whoami, create_session (has `prompt`, `idempotency_key`, view default terminal), send, send_to_parent, read_output, wait_for, list_approvals, approve (v26: docs/api.md:56-66). Off by default: needs `[web] mcp_enabled = true` plus a daemon restart, a TCP listener and a token; a core-only daemon serves none (docs/api.md:40-51; docs/guides/mcp-control.md:14, 68, 78). It could replace the whole exec layer of aoe.ts (116-242) in principle; no line-level fit, and prompt delivery to a terminal session over MCP was not verified.

## 4. Not verified

- Nothing was executed: no aoe 1.26 binary was run; all behaviour is from source.
- Exact stderr wording of daemon-side errors as wrapped by DaemonClientError (prefixes around the duplicate and profile messages).
- Default scope of the daemon's session list used by `remove`.
- Whether `group list --json` ever emits non-empty `children` in either version.
- How fresh `session show` status/agent_session_id is immediately after a local `session start`.
- `session stop`/`restart` routing in 1.26.
- v1.27.0.

WaitStatus enum head for reference (v26 session.rs:176-195):

```
   176
   177	#[derive(Clone, Copy, clap::ValueEnum)]
   178	pub enum WaitStatus {
   179	    Running,
   180	    Waiting,
   181	    Idle,
   182	    Error,
   183	}
   184
   185	impl From<WaitStatus> for Status {
   186	    fn from(s: WaitStatus) -> Self {
   187	        match s {
   188	            WaitStatus::Running => Status::Running,
   189	            WaitStatus::Waiting => Status::Waiting,
   190	            WaitStatus::Idle => Status::Idle,
   191	            WaitStatus::Error => Status::Error,
   192	        }
   193	    }
   194	}
   195
```
