# Proposal

## Why

Group 11 (Utilities) of the 2026-12 brew cycle (agentic-task-3x6d). mole moves 23 minors and changes
what `mole clean` deletes. The opt-out the manual names for the Trash is gone since 1.61.0, and a clean
now prunes Docker data. The installed 1.53.0 and 1.54.0 remove the whole Homebrew download cache on
every clean, and 1.54.0 (work Mac) also removes the AWS CLI login cache; 1.75.0 fixes both. llmfit
moves six patches with nothing breaking. ticker is already current on both Macs.

## What Changes

- Upgrade on both hosts, Intel first: mole 1.53.0/1.54.0 → 1.76.0, llmfit 1.1.16/1.1.20 → 1.1.22.
  Both candidates are past the snapshot (1.75.0, 1.1.20), and brew serves neither snapshot version.
- Intel: mole builds from source. If brew asks for it, go 1.27.4 → 1.27.5 builds first, as its own
  step.
- ticker stays at 5.3.0, its row and the newest release, on both hosts: no apply steps.
- `BREW_VERSIONS`: the mole and llmfit rows move.
- **BREAKING** (mole 1.61.0) `MOLE_SKIP_TRASH_CLEANUP` no longer exists. The Trash row of
  `mole clean --whitelist` is the only opt-out; the manual and the `mole-install` spec follow.
- **BREAKING** (mole 1.70.0) a real `mole clean` prunes Docker build cache older than 7 days and
  dangling images while Docker runs. The manual says so and names the whitelist row.
- Manual, mole: tick the Trash row and never write the whitelist file by hand; ignore the update
  notice and never run `mo update`; the first `mole purge`, dry run included, writes
  `~/.config/mole/purge_paths`; analyze deletes with Delete/⌫ then Enter, and its help shows
  `--json`; a `mole history` row.
- Manual, ticker: the permanent "↑ v5.3.0 available" notice (achannarasappa/ticker#382). Manual,
  llmfit: the TUI starts a local dashboard on 127.0.0.1:8787; `--no-dashboard` skips it.
- Not adopted, no Beads tasks: `mole slim`, uninstall docs (`--keep-data`), the upstream Mole agent
  skill and Claude plugin; llmfit's MCP server, `--codes` and `cluster`; ticker completions; a Trash
  or Docker whitelist on the hosts.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `mole-install`: the Trash requirement names the whitelist row as the only opt-out and warns that a
  whitelist file written by hand replaces mole's default protections.

## Impact

- dotfiles: `.chezmoitemplates/brew-versions`, `docs/manual.html`; `openspec/specs/mole-install` on
  archive.
- Intel Mac: mole, and go if brew asks, build from source; llmfit pours the tap tarball.
- Work Mac: the mole bottle and the llmfit tap tarball.
- Host config: none. `~/.config/mole` stays absent on both hosts.
- DATF, monolab, knowledge: none; nothing outside dotfiles uses these tools. agentic-task: the notes
  of agentic-task-3x6d.25 point at this change's candidates.
