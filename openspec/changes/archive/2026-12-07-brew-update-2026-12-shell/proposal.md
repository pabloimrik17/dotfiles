# Proposal

## Why

Group 6 (Shell) of the 2026-12 brew cycle (agentic-task-3x6d). starship 1.26.0 on both Macs runs a
program chosen by a cloned repository when the prompt renders in it (GHSA-r2hw-7cvg-2mf3, high);
only 1.28.0 fixes it. atuin 18.25 removed Atuin AI, so our `[ai]` config, `TERMINAL.md` and AI
permissions file describe a feature that no longer exists. zoxide 0.11.0 moves its database in a
one-way conversion, and direnv, installed and hooked into every prompt, has never been used.

## What Changes

- Upgrade on both hosts, starship first: starship → 1.28.0 (the snapshot named 1.27.0, which is
  still vulnerable), zoxide → 0.11.0, fzf → 0.75.0, atuin → 18.26.0. On the Intel Mac all four
  build from source.
- **BREAKING** zoxide 0.11.0 converts `db.zo` to `~/.local/share/zoxide/db.txt` and deletes the
  old file. Each host backs it up, runs the first query in the same command as the upgrade and
  compares the entry count.
- **BREAKING** atuin 18.24.2+ installs a launchd agent and an "atuin" Login Item, because we set
  `daemon.autostart`. Accepted; the spec and manual stop promising an in-memory search index.
- Remove direnv from dotfiles and uninstall it on both hosts, with bash where only direnv needed it.
- Remove Atuin AI from dotfiles: the `[ai]` block, `TERMINAL.md`, the AI permissions file (live
  copies deleted through `.chezmoiremove`), the zshrc comments, the manual rows and the
  `atuin-ai-context` capability. Each host deletes the old `?` sessions (`ai_sessions.db`).
- `starship.toml`: drop the 14 values equal to starship's defaults and the ~55 entries that never
  render (`[os.symbols]`, `[memory_usage]`, symbols of disabled modules).
- Small debt: television's dead `z` trigger, `FZF_CTRL_T_OPTS` (a copy of the default preview),
  `right:` in fzf's `--preview-window`, stale `~/.fzf.zsh` and `~/.fzf.bash`.
- Beads, to evaluate later: atuin threads, atuin's MCP server, atuin's Claude Code hook, fzf in a
  tmux popup, direnv (agentic-task-q3r7, tpy8, k68j, ahec, xa5z).
- Not adopted: `daemon-fuzzy` search, `bind_up_arrow`, a resync of the starship preset,
  `bind_ai_resume = false` (decided in the threads task).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `starship-config`: no value equal to a starship default; no symbols for modules that never
  render; the prompt character and directory truncation come from the defaults.
- `atuin-config`: the daemon runs under launchd and Ctrl+R uses the default search mode; no AI
  configuration; the retired AI files are removed from hosts.
- `atuin-ai-context`: every requirement removed.
- `television-config`: no `z` trigger.
- `markdown-viewer`: Ctrl+T reads the default preview instead of repeating it.
- `manual-web`: the atuin section drops AI and describes the daemon as it works.
- `zsh-aliases`: the direnv hook and package requirements are removed.
- `cli-tool-expansion`: `BREW_PACKAGES` drops `direnv` and lists `dolt`, still 32 entries.

## Impact

- dotfiles: `dot_config/starship.toml`, `dot_config/atuin/` (config, two files removed),
  `.chezmoiremove`, `dot_zshrc.tmpl`, `dot_config/television/config.toml`,
  `run_onchange_install-packages.sh.tmpl`, `.chezmoitemplates/brew-versions`,
  `tests/install-script.test.ts`, `docs/manual.html`, `README.md`.
- Host config: zoxide's database moves on each Mac; atuin adds a launchd agent and Login Item;
  direnv (and bash on the Intel Mac) is uninstalled; `~/.fzf.zsh` and `~/.fzf.bash` are deleted.
- Intel Mac: four source builds, each needing 13 GiB free; 24 GiB are free today.
- DATF, monolab, knowledge: no impact. agentic-task: five tasks to evaluate later.
