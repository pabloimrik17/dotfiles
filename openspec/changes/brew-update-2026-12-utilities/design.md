# Design

## Context

See proposal.md for motivation. State read on 2026-12-09, nothing upgraded:

|        | Intel personal Mac (reference host) | Work Mac (arm64, macOS 27.2.1) | Row    | Candidate |
| ------ | ----------------------------------- | ------------------------------ | ------ | --------- |
| mole   | 1.53.0, source build, pinned        | 1.54.0, bottle, pinned         | 1.53.0 | 1.76.0    |
| llmfit | 1.1.16, tap tarball, pinned         | 1.1.20, tap tarball, pinned    | 1.1.16 | 1.1.22    |
| ticker | 5.3.0, tap tarball, pinned          | 5.3.0, tap tarball, pinned     | 5.3.0  | 5.3.0     |

- The snapshot (2026-12-04) listed llmfit 1.1.15 and ticker 5.2.1 on the work Mac; a
  `brew-sync-frozen` run after it moved both. The work Mac's mole and llmfit are now past their rows.
- homebrew-core serves only mole 1.76.0. The llmfit tap went from 1.1.20 to 1.1.22 and never
  published 1.1.21. ticker 5.3.0 is still the newest release and tag.
- mole has no x86_64 bottle; the Intel Mac builds it with go. go.mod needs Go 1.26.0 (toolchain
  go1.26.10); go 1.27.4 is installed and brew offers 1.27.5. The formula reverted the tag that let
  brew reuse an outdated go (`a79e2f8a14`), so the dry run will probably list go first. The work Mac
  has no go and pours the arm64 bottle. llmfit and ticker download prebuilt tarballs on both arches,
  with no dependencies.
- Free space: 22 GiB on the Intel Mac, 40 GiB on the work Mac. Homebrew 7.0.19 and 7.0.20.
- `~/.config/mole` exists on neither host, so neither has the Trash whitelisted.
- Nothing outside dotfiles uses the three tools. In dotfiles: the install script (`BREW_TAPS`,
  `BREW_PACKAGES`, `pkg_bin`), the rows in `.chezmoitemplates/brew-versions`, the manual sections
  "Mac cleanup (mole)", the ticker rows and "Model sizing (llmfit)", the specs `mole-install`,
  `llmfit-install`, `ticker-install` and `ticker-config`, and `encrypted_private_dot_ticker.yaml.age`.
- `~/.ticker.yaml` was checked for the 5.3.0 currency changes without reading its values: it sets no
  `currency` and holds no lot quoted outside the US.
- The reports behind the dossier are in `evidence/`: `mole-1.54.0-1.64.0.md`,
  `mole-1.65.0-1.76.0.md` (with the formula), `llmfit.md` and `ticker.md`. Breaking and adopted
  findings were checked against the source at the tags. No candidate binary was run.

## Goals / Non-Goals

Goals:

- Both Macs on mole 1.76.0 and llmfit 1.1.22, pinned, with no drift warning; ticker unchanged.
- The manual matches what mole 1.76.0, llmfit 1.1.22 and ticker 5.3.0 do.

Non-Goals:

- Whitelisting the Trash or Docker on the hosts (decisions 4 and 5).
- The candidates left out in decisions 8 and 10.

## Decisions

Taken in the grill of 2026-12-09 and recorded in the Inbox thread "Brew 2026-12 · Utilities".

1. **The candidates are the current releases.** mole 1.76.0 and llmfit 1.1.22, read in full; nothing
   past the snapshot breaks. Alternative: the snapshot's 1.75.0 and 1.1.20, which brew no longer
   serves (1.75.0 would need a local tap).
2. **ticker leaves the apply.** Both hosts run 5.3.0, its row and the newest release. The dossier
   records what 5.3.0 does today.
3. **`MOLE_SKIP_TRASH_CLEANUP` leaves the manual and the spec.** Removed upstream in 1.61.0
   (654fcef4); the Trash row of `mole clean --whitelist` is the only opt-out. The manual sentence is
   true until a host upgrades, so the change lands in the apply's PR. The `mole-install` delta keeps
   the requirement and its scenario names.
4. **Tick the Trash row in the TUI; never write the whitelist file by hand.** A saved
   `~/.config/mole/whitelist` replaces mole's default protections (JetBrains and Playwright caches
   among them); the TUI writes the defaults back with the row. The setup still does not tick it for
   you. Alternative: tick it on both hosts during the apply.
5. **Docker pruning is documented, not whitelisted.** Since 1.70.0 a real `mole clean` runs
   `docker builder prune` (older than 7 days) and `docker image prune` (dangling) on a running local
   engine; containers, volumes and tagged images stay. The release note does not say so. The manual
   names the "Docker build cache and dangling images" whitelist row as the opt-out.
6. **Update notices are ignored, and the manual says so.** mole checks once a day after interactive
   commands and says "run mo update", which runs `brew update` before the pin stops the upgrade.
   ticker 5.3.0 replaces the footer's refresh timer with "↑ v5.3.0 available" for good: it compares
   the tag `v5.3.0` with `5.3.0` (fix in achannarasappa/ticker#382, unmerged). Neither can be turned
   off. One manual line per tool; no upstream comment.
7. **Manual fixes for purge and analyze.** The first `mole purge`, dry run included, saves the
   discovered roots (`~/WebstormProjects` here) to `~/.config/mole/purge_paths`; `mole purge --paths`
   edits them. In analyze, Delete/⌫ opens the confirmation and Enter confirms; `--help` lists
   `--json`, not `-json`.
8. **mole: only a `mole history` row is added.** Not adopted, no Beads tasks: `mole slim` (arm64,
   moves originals to the Trash), uninstall docs (1.76.0 preselects the app's own data;
   `--keep-data`), the upstream Mole agent skill and Claude plugin (they break "mole only when you
   type it").
9. **go 1.27.5 is accepted as mole's build dependency on the Intel Mac.** Only if the mole dry run
   lists exactly go and mole; it builds as its own step, with the disk check, before mole (rule R3.3).
   Anything else stops the apply. go has no row.
10. **llmfit: one manual clause on the TUI's local dashboard.** The TUI starts
    `llmfit --no-dashboard serve` on 127.0.0.1:8787 and writes `dashboard.pid`; `--no-dashboard`
    skips it. This predates the range. Not adopted, no Beads tasks: the MCP server
    (`serve --mcp`), `--codes`, `cluster`, the upstream llmfit-advisor skill, ticker completions.
11. **Verification never writes mole state.** `mole clean --dry-run`, `mole purge --dry-run` and
    `brew test mole` would create `~/.config/mole`; bare `llmfit` starts the dashboard. The apply
    checks with `--version` and `--help` only, and confirms `~/.config/mole` is still absent.
12. **The 2026-09 exploration's ticker claims are corrected here**, and the exploration file stays
    as it is. At 5.3.0 the cache is `~/Library/Caches/ticker/update-check.json` (not `cache.json`),
    there is no `--no-cache` flag, and the notice is permanent already, not from 5.4.0.

## Changelog dossier

Classes: adopt, simplify, remove a workaround, breaking, nothing to do. Candidates name the decision
that settled them. Sources are in `evidence/`.

### mole 1.53.0 → 1.76.0 (25 releases; 1.76.0 past the snapshot)

| Finding                                                                                               | Class                         | Lands in               |
| ----------------------------------------------------------------------------------------------------- | ----------------------------- | ---------------------- |
| 1.61.0: `MOLE_SKIP_TRASH_CLEANUP` removed; the whitelist Trash row is the only opt-out                | breaking (decision 3)         | dotfiles: manual, spec |
| A saved whitelist file replaces the default protections (predates the range; documented in 1.59.0)    | adopt: manual wording (D4)    | dotfiles: manual, spec |
| 1.70.0: clean prunes Docker build cache and dangling images; not in the release note                  | breaking (decision 5)         | dotfiles: manual       |
| 1.59.0: daily update check after interactive commands; 1.65.0 system proxy; 1.68.0 highlights         | adopt: manual line (D6)       | dotfiles: manual       |
| `mo update` runs `brew update` then `brew upgrade mole`                                               | adopt: manual line (D6)       | dotfiles: manual       |
| First `purge` writes `purge_paths`; 1.70.0 new default roots; 1.71.0/1.76.0 guards                    | adopt: manual line (D7)       | dotfiles: manual       |
| analyze: Delete/⌫ then Enter; `--help` shows `--json`                                                 | adopt: manual fix (D7)        | dotfiles: manual       |
| `mole history`; 1.61.0 operation log covers every change                                              | adopt: manual row (D8)        | dotfiles: manual       |
| 1.76.0: uninstall preselects the app's own data; `--keep-data`                                        | breaking, not documented (D8) | —                      |
| 1.62.0: `mole slim` (arm64); upstream agent skill and Claude/Codex plugin                             | candidate, not adopted (D8)   | —                      |
| 1.75.0: the Homebrew cache is no longer removed whole (1.53.0 and 1.54.0 remove it)                   | adopt: arrives                | the tool               |
| 1.75.0: `~/.aws/cli/cache` kept (1.54.0 removes it on the work Mac)                                   | adopt: arrives                | the tool               |
| 1.72.0/1.76.0: `~/.claude` protected, case-insensitive; no regression of the 2026-09 uninstall issue  | adopt: arrives                | the tool               |
| 1.56.0: `brew cleanup --prune=30` every 7 days without the size gate; pinned kegs survive             | nothing to do                 | —                      |
| 1.59.1: the Trash is skipped without Full Disk Access; the dry run lists it                           | nothing to do                 | —                      |
| 1.64.0: purge keeps `node_modules` without an npm/pnpm/yarn record (`bun.lock` not read)              | nothing to do                 | —                      |
| 1.66.0/1.76.0: uv, Bun, go and mise caches cleaned through their own commands                         | nothing to do                 | —                      |
| New targets: shut-down simulators, Playwright MCP cache leaves, NuGet, `brew --prefix`/var/log        | nothing to do                 | —                      |
| `mole status` stays read-only (writes only `status_prefs`)                                            | nothing to do                 | —                      |
| `mole completion` appends to `~/.zshrc`; the formula already installs completions                     | nothing to do                 | —                      |
| No CVE or GHSA; Go dependency bumps                                                                   | nothing to do                 | —                      |
| Formula: go build dependency, no x86_64 bottle, outdated go no longer reused; libexec layout (1.55.0) | breaking (build), decision 9  | Intel Mac              |

### llmfit 1.1.16 → 1.1.22 (1.1.21 and 1.1.22 past the snapshot)

| Finding                                                                                         | Class                        | Lands in         |
| ----------------------------------------------------------------------------------------------- | ---------------------------- | ---------------- |
| The tap skipped 1.1.21; it serves 1.1.22                                                        | nothing to do (decision 1)   | dotfiles: row    |
| The TUI starts a dashboard on 127.0.0.1:8787 and writes `dashboard.pid` (predates the range)    | adopt: manual clause (D10)   | dotfiles: manual |
| 1.1.22: `--codes`; display strings in JSON deprecated for the next major                        | candidate, not adopted (D10) | —                |
| 1.1.19: `cluster` subcommand writes `cluster.toml`                                              | candidate, not adopted (D10) | —                |
| MCP server (`serve --mcp`), `estimate_concurrency` new in 1.1.22                                | candidate, not adopted (D10) | —                |
| Upstream `llmfit-advisor` skill (installs the core formula)                                     | candidate, not adopted (D10) | —                |
| Stricter argument parsing; sizing flags global                                                  | nothing to do: no caller     | —                |
| `--memory-percent`, `fit --show-incompatible`, `bench --tool-calls`, LM Studio, resumable bench | nothing to do: arrives       | —                |
| `dirs` 6 → 7 (Windows only); macOS paths and `LLMFIT_*` variables unchanged                     | nothing to do                | —                |
| No new network call at startup; no telemetry                                                    | nothing to do                | —                |
| Formula: version and checksums only; x86_64 macOS tarball published; no completions             | nothing to do                | —                |

### ticker 5.3.0 (no upgrade)

| Finding                                                                                   | Class                        | Lands in         |
| ----------------------------------------------------------------------------------------- | ---------------------------- | ---------------- |
| Update check at each TUI start; permanent "↑ v5.3.0 available"; no opt-out; #382 unmerged | breaking (UX), decision 6    | dotfiles: manual |
| `currency` must be blank or three upper-case letters                                      | nothing to do: not set       | —                |
| Position weights wrong for lots not quoted in USD (fix unreleased)                        | nothing to do: none held     | —                |
| Minor-currency quotes (GBp and others)                                                    | nothing to do                | —                |
| `completion` subcommand; the formula installs none                                        | candidate, not adopted (D10) | —                |
| Config keys and `~/.ticker.yaml` lookup unchanged                                         | nothing to do                | —                |
| Build only: Go 1.26.4, govulncheck as a tool                                              | nothing to do                | —                |
| 2026-09 exploration claims (`cache.json`, `--no-cache`, "from 5.4.0")                     | fact correction (D12)        | this design      |

## Risks / Trade-offs

- [The mole dry run lists more than go and mole] → pin mole again, stop and ask in the thread.
- [An Intel build fails] → stop before the work Mac and report in the thread (rule R4).
- [A check runs `mole clean` on a host whose Trash is not whitelisted] → the apply runs only
  `--version` and `--help` (decision 11).
- [The manual's `MOLE_SKIP_TRASH_CLEANUP` sentence is wrong between the Intel upgrade and the merge]
  → a few hours; the PR fixes it.
- [The tap or homebrew-core moves past the candidates before the apply] → task 1.1 reviews the new
  releases first (rule R3.1).
- [The work Mac's local chezmoi drift] → path-limited `chezmoi apply` (Beads memory
  work-mac-chezmoi-local-drift).

## Migration Plan

1. Intel: go if the dry run asks for it, then mole; llmfit.
2. Work Mac: mole (bottle); llmfit.
3. One PR: the two rows, the manual, the `mole-install` delta. It merges once CI is green.
4. `chezmoi update` on both hosts; no drift warning remains for the group.

Rollback: brew offers no older version (rule R8), so a failed upgrade stops the apply and is
reported.
