# Proposal

## Why

Group 5 (Agent sessions) of the 2026-12 brew cycle (agentic-task-3x6d). aoe jumps 12 minors
(1.14.0 on the Intel Mac, 1.16.0 on the work Mac → 1.26.0): better status detection for Claude Code,
a daemon that sends notifications with the TUI closed, and a one-way data migration. tmux 3.8 and
terminal-notifier 3.1.0 come with it. On the work Mac terminal-notifier 3.1.0 is already installed
and macOS denies it notifications, so AoE's status hooks have been silent there with no error
anywhere; the Intel Mac will lose its permission the same way when it upgrades.

## What Changes

- Upgrade on both hosts: tmux → 3.8 (with libevent 2.1.13_1, utf8proc 2.12.0 and jemalloc),
  terminal-notifier → 3.1.0 (Intel only; the work Mac has it), aoe → 1.26.0. On the Intel Mac all
  are source builds; aoe's needs `node`, which is built and then uninstalled.
- Each host upgrades in a window the owner opens: AoE closed, the apply run from a terminal outside
  tmux, and the tmux server restarted by the owner at the end. `~/.config/agent-of-empires` is
  archived first, because aoe's data migration is one way.
- **BREAKING** aoe 1.18 replaces `session.trash_retention_days` with
  `session.trash_retention_minutes`. The managed value becomes `14400`.
- **BREAKING** aoe 1.26 writes different Claude Code hook commands than the 1.14 ones the settings
  template hardcodes. The template stops carrying them: AoE owns its hook groups, and the merge
  leaves every live hook group alone.
- **BREAKING** terminal-notifier 3 needs a notification permission and reports a refusal only on
  stderr, which AoE discards. The owner grants it on each host, and `chezmoi apply` warns when
  `terminal-notifier -diagnose` fails.
- **BREAKING** tmux 3.8 underlines the current window under Catppuccin (catppuccin/tmux#608).
  `dot_tmux.conf` sets `window-status-current-style nounderscore`.
- One dotfiles PR after both hosts upgrade:
    - the aoe, tmux and terminal-notifier rows of `BREW_VERSIONS`;
    - AoE config: the retention key; managed rows equal to the 1.26 default are removed
      (`theme.color_mode`, `session.agent_status_hooks`, `session.confirm_delete`, `tmux.mouse`);
      `telemetry.enabled = false`; `session.auto_stop_idle_secs = 14400`; one fixed sound for waiting
      and one for error, the other transitions silent; a click on a notification focuses Ghostty;
    - theme: the new `favorite` role;
    - tmux: `set -g mouse on` removed (the 3.8 default); the Catppuccin plugin moves to v2.3.2 and
      our `fill` append goes, if the apply sees the prompt paint the same;
    - Claude settings merge and its tests; manual and README.
- Beads, to evaluate later: a reminder for a session still waiting, `remain-on-exit failed-key` for
  `wsh`, a modal pane for the gh-dash tuicr review, `aoe session wait` in DATF, AoE's structured
  view with its account failover, AoE's `/mcp` server (agentic-task-xnf9, t4tv, 3hnl, 4j95, 1ztl,
  hkfq).
- Not adopted: the daemon as a login service, `startup_recovery_wake`,
  `pre_trust_agent_folders`, AoE plugins, `-action`/`-reply` notification buttons.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `agent-manager`: managed keys follow the 1.26 schema and drop the rows equal to its defaults;
  telemetry off; idle sessions stop after 4 hours; fixed sounds for waiting and error; notifications
  focus the terminal on click; `chezmoi apply` warns when notifications are not authorized; the
  theme maps `favorite`.
- `claude-hooks`: the managed settings no longer carry AoE's hooks.
- `claude-settings-merge`: live hook groups pass through the merge untouched.
- `tmux-config`: the mouse comes from the tmux default; the current window is not underlined.
- `tmux-catppuccin`: the plugin is pinned to v2.3.2, an existing checkout moves to the pinned tag,
  and the message `fill` comes from the plugin.

## Impact

- dotfiles: `dot_config/private_agent-of-empires/modify_private_config.toml` and its theme,
  `dot_claude/modify_settings.json.tmpl`, `dot_tmux.conf`, `run_onchange_install-packages.sh.tmpl`,
  `.chezmoitemplates/brew-versions`, a new `run_after_` script, `tests/`, `docs/manual.html`,
  `README.md`.
- Host config: on each Mac every agent session ends once (tmux server restart); AoE's data
  migrates to schema 63 with no way back short of the archive; an aoe daemon stays running; the
  owner grants the notification permission by hand. On the Intel Mac the owner switches
  `xcode-select` to Xcode for one build and back.
- Intel Mac: six source builds plus node, each needing 13 GiB free; 11 GiB are free today.
- DATF: no code change. ghd-aoe: one fix, found when the apply checked both against 1.26 on the
  Intel Mac: it waits for a revived session to settle (agentic-task-3x6d.13.1), merged before the
  work Mac is touched. monolab, knowledge: no impact.
- agentic-task: six tasks to evaluate later; agentic-task-4wv items 1 and 2 are re-run by the apply.
