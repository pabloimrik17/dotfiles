# mole 1.65.0 → 1.76.0: upstream review (brew update 2026-12, group 11 "Utilities")

Read-only review, 2026-12-09. Installed: Intel Mac 1.53.0, built from source (receipt `poured_from_bottle: false`, 2026-09-12), pinned, frozen as `mole|1.53.0` (`.chezmoitemplates/brew-versions:42`). The work Mac has 1.54.0 from a bottle (per the brief; I did not reach it). Snapshot candidate: 1.75.0 (2026-11-27). Current candidate: 1.76.0 (2026-12-05), past the snapshot. homebrew-core HEAD now serves only 1.76.0 (`a79e2f8a14`). This file covers V1.65.0..V1.76.0 (12 releases); V1.54.0..V1.64.0 is in the sibling file. Sections 3 and 4 cover the whole span from 1.53.0 to 1.76.0. Items in 1.76.0 are marked "past the snapshot".

Sources: `gh release view` for V1.64.0–V1.76.0, every English changelog and Thanks section read in full; the Chinese list too for V1.65.0–V1.67.0 (it matches the English). A blobless clone of tw93/Mole at V1.76.0, plus `git diff V1.64.0 V1.76.0 -- lib bin mole cmd` (109 files, +15524/−2554). `git log V1.64.0..V1.76.0` (780 commits), filtered by surface keywords, with the commit bodies of 654fcef4, 4075102a and cd8e095c. `docs/incidents.md` entries I-01..I-163 added in the range. `go.mod` at every tag. homebrew-core `Formula/m/mole.rb`: all 60 commits from 1.52.0 to HEAD, with the formula text at 1.53.0 (three revisions), 1.54.0, 1.55–1.64, 1.65.0, 1.71.0 (three revisions), 1.75.0, 1.76.0 and HEAD. `brew info/list mole` and the installed `INSTALL_RECEIPT.json` / `.brew/mole.rb`. `gh api repos/tw93/Mole/security-advisories`. Host listing: `~/.config/mole` is absent, while `~/.cache/mole` and `~/Library/Logs/mole` exist (I did not read the logs).

## 1. Per-release table

Legend: in "what I read", **src** means I read the diff or the source at the tag, and **subj** means I read only the commit subject or the incident row. In "findings", a claim with no file:line cite here or in sections 2–3 is release-note-only and is marked (RN).

| version                     | date       | what I read                                                                                                                                                                                                      | findings for us                                                                                                                                                                                                                                                                                                             |
| --------------------------- | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| V1.65.0                     | 2026-10-27 | release body (8 items) in full, Chinese list compared; src: 2748db02 (update.sh proxy), a152d651 (caches.sh), browser_clones.sh, go.mod; subj: 16f5c5d7                                                          | The background update check follows the macOS system proxy and waits 4/6 s (F7). Brave/Edge/ego signing clones under `DARWIN_USER_DIR/X` are removed while the browser is idle. Legacy flat analyzer-cache sweep (no effect here). Analyze refuses folders holding runtime state (RN). Kitty and Jupyter files kept (RN).   |
| V1.66.0                     | 2026-10-29 | body (7), Chinese compared; src: clean_uv_cache at V1.65.0/V1.76.0, app_caches.sh; subj: cf2482c5, f8d57532, f954e2fd, e4686b6e                                                                                  | uv/Bun cleared only through their own commands (F11). Assets, logs and caches of shut-down simulators removed (F13). npx/pnpm dlx kept (RN; pnpm dlx is in SAFETY_WHITELIST, base.sh). `purge --debug` fix (RN).                                                                                                            |
| V1.67.0                     | 2026-10-31 | body (9), Chinese compared; src: user.sh diff (clean_trash, Mail), dev.sh:4849-4856; subj: 5b62cc12, 3aa4ed7f, 1bc5f1d5                                                                                          | Trash emptying shows a count and still empties (user.sh diff). The old Claude Code version is kept while a session runs (dev.sh:4849-4856). Mail removes only untouched copies (`_mail_attachment_is_untouched_copy`). Chrome/Brave caches wait for the browser to quit (subj). New output format (RN).                     |
| V1.68.0                     | 2026-11-03 | body (7); src: common.sh:175-190 (highlights); subj: 1c3fb329, e50a170a, 80d88ea6, 17d94dd5                                                                                                                      | `mo update` fetches the release highlights (an extra api.github.com call). Analyze refuses iCloud Drive structure (subj); the prompt reads "Move to Trash" (view.go:458-463). Touch ID single prompt (RN). Calmer status thresholds (RN).                                                                                   |
| V1.69.0                     | 2026-11-04 | body (4); src: go.mod; subj: a08c6885, 94a8af5c                                                                                                                                                                  | Deps: gopsutil 4.26.10, purego 0.11.2. APFS snapshots of other backup apps listed (RN).                                                                                                                                                                                                                                     |
| V1.70.0                     | 2026-11-08 | body (8); src: 4075102a (body and diff), purge_shared.sh, dev.sh@V1.70.0; subj: 8abe329d, 8429b27d, 433fde60, ae5a6eb5, 57f2f633                                                                                 | **New: `mo clean` prunes the local Docker build cache and dangling images; the release note does not say so (F2).** `~/Developer` and `~/.t3/worktrees` join the purge defaults (src). An unreadable or linked `purge_paths` stops purge instead (I-43/I-44, subj). Running Electron apps keep their caches (subj).         |
| V1.71.0                     | 2026-11-10 | body (8); subj: 6f2c0ce5, c73bb7c9, 2ed8427b, 5cbe27b7, 157296a6                                                                                                                                                 | Purge skips artifacts with open files or a running build (subj and I-52). Test-only env seams no longer honoured in real runs (I-64). `--with-data` no longer preselects UTM/VirtualBuddy (subj). Status memory/Bluetooth fixes (RN).                                                                                       |
| V1.72.0                     | 2026-11-14 | body (8); src: app_protection.sh:664-685, go.mod; subj: 830f5e68, d3d162a9, 5066e7fd, a11221aa                                                                                                                   | `~/.claude` protected (F4). x/sys 0.50.0. Analyze refuses whole head folders (subj). Colima review row (subj).                                                                                                                                                                                                              |
| V1.73.0                     | 2026-11-18 | body (7); src: completion.sh diff; subj: c7523ef1, c47ea46e, fc4316b0                                                                                                                                            | Uninstall matches the CFBundleName of numbered apps (subj, I-78); the dotdir guards still hold (F4, src). Fish completion fix (src).                                                                                                                                                                                        |
| V1.74.0                     | 2026-11-21 | body (8); subj: abaa094a, 1041c3ae, 90b3e1a8, 760a523b, 7ea26eac                                                                                                                                                 | A dry run names the families it skipped while Xcode/Simulator was open (I-87, subj). Online-only files skipped (subj). Analyze refuses ssh-agent/tmux temp folders (subj). OSC 7501 (RN).                                                                                                                                   |
| V1.75.0 (snapshot)          | 2026-11-27 | body (7); src: user.sh:396, dev.sh:2119, user.sh:3495-3725, whitelist.sh diff, 91b5991a, go.mod; subj: 6fafdfc8, c6d3bb4d                                                                                        | Homebrew cache no longer swept whole (F9). `~/.aws/cli/cache` kept (F12). Review-only agent worktree rows (F5). Whitelist saved atomically (src). Ctrl-C stops a brew `mo update` (subj). x/ansi 0.11.10.                                                                                                                   |
| V1.76.0 (past the snapshot) | 2026-12-05 | body (7); src: cd8e095c (body), bin/uninstall.sh, help.sh, dev.sh:1244-1248/6683-6711, brew.sh:321, project.sh, whitelist.sh, 1de8c341, go.mod; subj: c837c0b1, 03161a48, 3edd83a8, 404666d1, 9fc5e13a, a57d66ed | Uninstall default flip plus `--keep-data` (F3). Case-folded `~/.claude` protection (I-158, subj). Playwright MCP cache leaves cleaned (F8). Purge guards (F6). `GOTOOLCHAIN=local` (F10). `brew cleanup` 120 s. NuGet caches (not in the release note). Ghostty Touch ID focus (I-136, subj). x/ansi 0.12.0, purego 0.11.3. |

## 2. Findings

### F1. `MOLE_SKIP_TRASH_CLEANUP` no longer exists

- Class: breaking (our docs). It was introduced before this range, in V1.61.0, and the sibling file 1.54–1.64 owns its origin; the fact at the candidate is this file's.
- Lands in: dotfiles `docs/manual.html` ("Mac cleanup (mole)" warn box). It is also named in `openspec/specs/mole-install/spec.md` (scenario "Behaviour is documented if not suppressed").
- Evidence:
    - Commit 654fcef4 ("hard-code undocumented tuning env var defaults"; its body says "the whitelist Trash row is the supported way to keep it").
    - `git grep` finds the variable at V1.60.0 (`lib/clean/user.sh:311`) and nothing at V1.61.0, V1.64.0, V1.75.0 or V1.76.0.
    - At V1.76.0, `clean_trash` checks only `is_path_whitelisted "$HOME/.Trash"` (`lib/clean/user.sh:42-45@V1.76.0`).
    - The variable still works on 1.53.0 (Intel) and 1.54.0 (work Mac).
- What we would do: drop the "(An undocumented MOLE_SKIP_TRASH_CLEANUP=1 also works …)" sentence from the manual. Reword the spec scenario through a delta in the update change, since the requirement itself is unchanged.

### F2. `mo clean` prunes Docker build cache and dangling images (V1.70.0)

- Class: breaking (behaviour; touches Docker data on our never-touch list; the release note only says "Docker stays local").
- Lands in: dotfiles `docs/manual.html` (clean description), or host config (whitelist row). Owner decision, Q2.
- Evidence:
    - The function is new in 4075102a (first tag V1.70.0): `clean_docker_unused_data` at `lib/clean/dev.sh:1563-1636@V1.70.0` and `lib/clean/dev.sh:1979-2052@V1.76.0`.
    - It runs `env BUILDX_BUILDER=<local context> docker builder prune -f --filter until=168h` and `docker image prune -f`, and only when the endpoint is a local unix socket and the engine answers. It never starts Docker Desktop.
    - The commit body says containers, volumes, networks and tagged images are never touched.
    - No `builder prune` or `image prune` appears at V1.53.0 or V1.64.0 (`git grep`).
    - The opt-out is the whitelist row `Docker build cache and dangling images|$HOME/Library/Containers/com.docker.docker/Data` (`lib/manage/whitelist.sh:175@V1.76.0`). It is not in `DEFAULT_WHITELIST_PATTERNS` (`lib/core/base.sh:217-235@V1.76.0`), so the prune is on by default.
    - The dry run prints "would prune …".
    - This host has `/Applications/Docker.app` and `/usr/local/bin/docker`. OrbStack is not installed; its data is report-only (`lib/clean/dev.sh:2104@V1.76.0`).
- What we would do: add a line to the manual saying a real `mole clean` prunes Docker build cache older than 7 days and dangling images while Docker runs, with the whitelist row as the opt-out. Or accept it silently.

### F3. Uninstall preselects the app's own identifier data (V1.76.0, past the snapshot)

- Class: breaking (behaviour).
- Lands in: —. The manual does not document `mole uninstall`; adding a row is optional.
- Evidence:
    - cd8e095c. Default `MOLE_UNINSTALL_WITH_DATA=own` (`bin/uninstall.sh:2138@V1.76.0`), where V1.75.0 had `=0` (`bin/uninstall.sh:2103@V1.75.0`).
    - New `--keep-data` (`bin/uninstall.sh:2161-2162`; `lib/core/help.sh:75-76@V1.76.0`).
    - The commit body: only leaves equal to the bundle id under the per-app `~/Library` roots start selected; name-matched folders and home dot folders stay unselected. Files still go to the Trash (`MOLE_DELETE_MODE=trash`, `bin/uninstall.sh:2134`).
    - Interaction with our Trash claim: an uninstall followed by a `mole clean` without the Trash whitelisted deletes that data for good.
- What we would do: nothing required. If uninstall ever gets a manual row, name `--keep-data`.

### F4. `~/.claude` protection and the uninstall watch item

- Class: nothing to do (positive; arrives with the upgrade). No regression of the 2026-09 finding.
- Lands in: —
- Evidence:
    - V1.72.0 830f5e68 adds `should_protect_path` cases for `$lower_home/.claude`, `*/.claude/projects`, `file-history` and `history.jsonl`, and refusals for plans, tasks, plugins, skills, backups and paste-cache (`lib/core/app_protection.sh:664-685@V1.76.0`).
    - The same code records I-73: V1.36.3 had deleted `~/.claude/projects`.
    - V1.76.0 03161a48 makes the matching case-insensitive (I-158).
    - Uninstall:
        - Names derive no top-level dotdir (`app_protection.sh:1656-1660@V1.76.0`).
        - XDG candidates named `claude|opencode|codex|gemini` under `$HOME`, `~/.config`, `~/.local/share` or `~/.cache` are skipped (`_path_belongs_to_independent_cli`, `app_protection.sh:1179-1205`, applied at `:1893`).
        - Shared roots `~/.config`, `~/.local{,/bin,/lib,/share,/state}` and `~/.cache` are never candidates (`:374-391`).
        - The numbered-app (V1.73.0) and multi-word (V1.76.0 c837c0b1) matching changes do not touch these paths.
    - This host has `/Applications/Claude.app`, `~/.local/share/claude` and `~/.cache/claude`, so the guard is exercised here.
    - Purge does reach `~/.claude/worktrees` (`lib/clean/purge_shared.sh:73`); it is absent on this host.
- What we would do: nothing.

### F5. Review-only "AI agent worktrees" rows (V1.75.0)

- Class: nothing to do (new local reads, no deletion).
- Lands in: —
- Evidence:
    - 82a975fc (first tag V1.75.0). `mole_agent_recorded_project_folders` reads `~/.claude.json` (`plutil -extract projects`), `~/.codex/config.toml` and `~/.codex/state_*.sqlite` (`lib/clean/user.sh:3495-3525@V1.76.0`).
    - `report_agent_worktree_candidates` only prints `mole_review_row` for `<repo>/.claude/worktrees` and `.codex/worktrees` of 1 GB or more. The source comment says "Report only … removal stays a manual git worktree remove" (`user.sh:3688-3725`).
    - It reaches repos under `~/WebstormProjects` through `~/.claude.json`, for sizing only.
- What we would do: nothing.

### F6. Purge scope and guards (V1.70.0, V1.71.0, V1.76.0)

- Class: candidate (doc decision, Q5).
- Lands in: dotfiles `docs/manual.html`, or host config (`~/.config/mole/purge_paths`).
- Evidence:
    - Defaults at V1.76.0: `~/www`, `~/dev`, `~/Projects`, `~/GitHub`, `~/Code`, `~/Workspace`, `~/Repos`, `~/Development`, `~/Developer` (new, 8429b27d, V1.70.0), `~/Library/CloudStorage`, `~/.codex/worktrees`, `~/.claude/worktrees` and `~/.t3/worktrees` (new, V1.70.0) (`lib/clean/purge_shared.sh:55-75@V1.76.0`). None of these roots exists on this host.
    - When `purge_paths` is missing, `load_purge_config` runs at script load (`lib/clean/project.sh:209-286`; sourced at `bin/purge.sh:31`, before `--dry-run` is parsed at `:353`). It discovers `$HOME/*/` project containers and writes them to `~/.config/mole/purge_paths` (`project.sh:99-147`, `:200-205`, `:272`).
    - So the first `mole purge --dry-run` writes that file. Incidents I-43, I-44 and I-49 confirm the dry-run write path.
    - It would list `~/WebstormProjects`: `is_project_container` probes `find -maxdepth 2` for `PROJECT_INDICATORS` (`package.json` among them), skipping dot, sync and system folders (`project.sh:39-97`). This host has `~/WebstormProjects/{agentic-task,dotfiles,…}/package.json`.
    - Guards gained in range:
        - Open files or a running build (6f2c0ce5, V1.71.0).
        - Artifacts named by user LaunchAgents (404666d1, V1.76.0).
        - `should_protect_path` targets such as `.claude/skills/*/__pycache__` (9fc5e13a, V1.76.0, I-156).
        - Home-root cloud-sync folders (271beaf6, V1.76.0).
        - `.DS_Store` ignored when judging age (3edd83a8, V1.76.0; `project.sh:2190-2192`).
    - The last one means more `node_modules` in Finder-browsed worktrees read as idle for 7 days or more (`MIN_AGE_DAYS=7`, `project.sh:17`), so more rows start selected (`project.sh:2482-2487`).
- What we would do: state in the manual that the first `mole purge` (dry run included) saves the discovered roots to `~/.config/mole/purge_paths`, and that `mole purge --paths` edits them. Keep "no chezmoi-managed mole config" (spec).

### F7. Update check, `mo update` and network calls

- Class: candidate (manual warning, Q4).
- Lands in: dotfiles `docs/manual.html`.
- Evidence:
    - `check_for_updates` (`lib/manage/update.sh:975-1028@V1.76.0`) runs in the background at most once a day, from bare `mole` (`mole:435`) and from interactive commands. It skips them when stdin, stdout or stderr is not a TTY, and for `--json`, `--help` and `--list` (`run_mole_command`, `update.sh:1030-1040`).
    - For a brew install it fetches `https://formulae.brew.sh/api/formula/mole.json` (`update.sh:702-708`). Since V1.65.0 (2748db02) it adopts the macOS system proxy from `scutil --proxy` when no proxy env is set (`update.sh:548-583`).
    - After an update, the release highlights come from `api.github.com/repos/tw93/mole/releases/tags/V<ver>` (1c3fb329, V1.68.0; `lib/core/common.sh:175-190`).
    - `mo update` on a brew install runs `brew update` then `brew upgrade mole` (`common.sh:220`, `:237`). That conflicts with the freeze. The pin makes the upgrade fail, but `brew update` still runs.
    - The cached notice exists on this host (`~/.cache/mole/update_message`).
    - No telemetry found: the only `curl`/`wget`/`https` calls in `mole`, `lib` and `bin` are update, installer or highlights lookups, and `cmd/` has no `net/http`.
- What we would do: add one manual line: "Ignore mole's update notice; do not run `mo update`. Versions move through BREW_VERSIONS."

### F8. Playwright MCP profile caches (V1.76.0, past the snapshot)

- Class: nothing to do (touches browser data: cache leaves only).
- Lands in: —
- Evidence:
    - 4cd3af0b (I-148). `clean_playwright_mcp_caches` removes only `Default/{Cache,Code Cache,GPUCache,DawnGraphiteCache,DawnWebGPUCache}` of idle `~/Library/Caches/ms-playwright-mcp/mcp-*` profiles; it skips linked leaves and profiles in use (`lib/clean/dev.sh:6663-6711@V1.76.0`).
    - The default whitelist narrows from `ms-playwright*` to `ms-playwright` (`lib/core/base.sh:217-221`).
    - This host has 10 `mcp-chrome-*` profiles. Cookies and logins are outside the leaves.
- What we would do: nothing.

### F9. Homebrew caches

- Class: nothing to do (fixes arrive).
- Lands in: —
- Evidence:
    - The User app cache sweep skips `~/Library/Caches/Homebrew` (b6b1af96, V1.75.0; `lib/clean/user.sh:396@V1.76.0`).
    - At V1.53.0 the sweep loops over `"$HOME/Library/Caches"/*` (`lib/clean/user.sh:168@V1.53.0`), with no Homebrew skip and no Homebrew entry in `lib/core/base.sh@V1.53.0`. So on our 1.53.0 a real `mole clean` removes that cache whole (matches I-115).
    - `brew cleanup --prune=30` timeout goes from 20 s to 120 s (cd9ae05a, V1.76.0; `lib/clean/brew.sh:321`).
    - On Intel, where everything builds from source, the old wipe forces source re-downloads.
- What we would do: nothing.

### F10. Go cleanup no longer fetches toolchains or wipes the module cache

- Class: nothing to do (safety fix, V1.76.0).
- Lands in: —
- Evidence: d374dc56 (I-143). `go clean` runs as `env GOFLAGS=-modcacherw GOTOOLCHAIN=local …` (`lib/clean/dev.sh:1244-1248@V1.76.0`). I-120 (user GOFLAGS `-modcache` wiped the module cache) is fixed in the same area.
- What we would do: nothing.

### F11. uv cache

- Class: nothing to do (touches `~/.cache/uv` through its owner).
- Lands in: —
- Evidence: `clean_uv_cache` runs `uv cache prune` on `uv cache dir` (`lib/clean/dev.sh:247-264@V1.76.0`). It removes entries directly only when uv cannot be resolved and no uv process runs (`:263`). V1.65.0 still had a direct `safe_clean "$uv_cache_path"/*` (`dev.sh:144@V1.65.0`); cf2482c5 (V1.66.0) removed it.
- What we would do: nothing.

### F12. Work Mac (1.54.0): AWS CLI credential cache wiped on every clean

- Class: candidate (upgrade urgency on the work Mac, Q7).
- Lands in: host config (work Mac upgrade).
- Evidence: `safe_clean ~/.aws/cli/cache/* "AWS CLI cache"` (`lib/clean/dev.sh:1321@V1.54.0`). V1.76.0 keeps it (`lib/clean/dev.sh:2119`; 8a60a52c, V1.75.0, I-101). I-109 (`~/.kube/cache` tokens) was fixed in the same release. The work Mac installs `awsesh` (work branch of `BREW_PACKAGES`). Whether awsesh uses `~/.aws/cli/cache` is not verified.
- What we would do: upgrade the work Mac with this cycle rather than later.

### F13. Simulator data

- Class: nothing to do (rebuildable; touches Xcode/simulator data).
- Lands in: —
- Evidence: shut-down devices lose `MobileAsset/AssetsV2`, `db/diagnostics`, `db/uuidtext`, `Library/Caches` and the poster store (`lib/clean/app_caches.sh:68-74@V1.76.0`, V1.66.0), with a guard while Simulator runs (`:57-59`). `simctl delete unavailable` is older (`lib/clean/dev.sh:2889@V1.53.0`).
- What we would do: nothing.

### F14. Release notes that overstate or understate

- Class: nothing to do.
- Lands in: —
- JetBrains (V1.76.0): the note says clean "adds unused JetBrains IDE caches". The code only prints review rows (`_report_large_unused_jetbrains_dirs`, `lib/clean/user.sh:4197-4214`, `:4455-4458`), and JetBrains caches stay default-whitelisted (`base.sh:230-233`). WebStorm's cache is not removed.
- Docker (V1.70.0): understated; see F2.

### New or changed cleanup targets in the range, against our never-touch list

Our list: `~/.config/chezmoi/key.txt`, `~/.local/share/chezmoi`, `~/.claude`, `~/.config/*`, `~/.local/bin`, `~/.local/share/mise`, `~/.cache/uv`, `~/WebstormProjects`, Homebrew caches, Docker/OrbStack, Xcode/simulators, browser data. "Kept" rows are new protections.

| target                                                                                                  | release                      | path / cite                                                                                                                                 | touches our list?                                                            |
| ------------------------------------------------------------------------------------------------------- | ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| Browser signing clones                                                                                  | 1.65                         | `DARWIN_USER_DIR/X/*.code_sign_clone`, idle browsers only (`lib/core/browser_clones.sh:3-10`)                                               | browser data: temp clones only, not profiles                                 |
| Legacy analyzer cache                                                                                   | 1.65                         | top-level `~/.cache/mole/*.cache` (`lib/clean/caches.sh:17-31`)                                                                             | no (mole's own)                                                              |
| Shut-down simulator leaves                                                                              | 1.66                         | `lib/clean/app_caches.sh:68-74`                                                                                                             | **Xcode/simulators** (F13)                                                   |
| uv / Bun via their own commands                                                                         | 1.66                         | `lib/clean/dev.sh:247-264`                                                                                                                  | **`~/.cache/uv`** (owner prune, F11)                                         |
| Vesktop, BrowserOS, Yarn Berry global caches                                                            | 1.66–1.67                    | RN; 5aef2dad subj                                                                                                                           | BrowserOS: browser caches only                                               |
| Chrome/Brave/Chromium caches and Service Workers wait while the browser runs                            | 1.67, 1.75                   | `_user_cache_root_held_by_singleton` (user.sh diff); 3aa4ed7f, eb86d3d3 subj                                                                | browser data (stricter guard)                                                |
| Mail attachments: untouched copies only                                                                 | 1.67                         | `_mail_attachment_is_untouched_copy` (user.sh diff)                                                                                         | no                                                                           |
| Old Claude Code / Cursor Agent / Copilot versions, kept while running                                   | 1.67, 1.75                   | `lib/clean/dev.sh:4849-4856`                                                                                                                | `~/.local/share/claude/versions` (Claude Code binaries, not `~/.claude`)     |
| Docker builder/image prune                                                                              | 1.70                         | `lib/clean/dev.sh:1979-2052`                                                                                                                | **Docker** (F2)                                                              |
| Cypress, Camoufox, Puppeteer, Buzz, llama.cpp kept                                                      | 1.67–1.71                    | `lib/core/base.sh:221-223`; SAFETY list `base.sh:250-290`                                                                                   | no                                                                           |
| T3 Code preview caches                                                                                  | 1.70                         | RN                                                                                                                                          | no                                                                           |
| Colima VM data (review row)                                                                             | 1.72                         | 5066e7fd subj                                                                                                                               | no                                                                           |
| Dart analysis cache, Aerial partial downloads, Postman caches                                           | 1.73–1.74                    | RN; I-76                                                                                                                                    | no                                                                           |
| `brew cleanup --prune=30` 120 s; Homebrew cache root kept                                               | 1.75–1.76                    | `lib/clean/brew.sh:321`; `lib/clean/user.sh:396`                                                                                            | **Homebrew caches** (F9)                                                     |
| `gh` cache                                                                                              | pre-range, logged since 1.74 | `clean_github_cli_cache` removes the local cache leaf `gh`; no `gh` subcommand (`lib/clean/dev.sh:304-345`)                                 | no                                                                           |
| AWS CLI, kube, SonarScanner, Oh My Zsh caches kept                                                      | 1.75                         | `lib/clean/dev.sh:2119`; RN for the rest                                                                                                    | no                                                                           |
| Cursor/Notion/Figma/Codex desktop caches                                                                | 1.75                         | RN; Codex state under `~/.codex` protected (`app_protection.sh:654-661`)                                                                    | no                                                                           |
| Stale update packages (Lark/Feishu, ego/Tabbit), unsaved Instruments `*.ktrace` in the Darwin temp root | 1.75                         | 91b5991a (src)                                                                                                                              | no (Instruments: day-old temp traces, only while Instruments is not running) |
| Leaked Puppeteer / agent-browser-chrome temp profiles                                                   | 1.75–1.76                    | `lib/clean/dev.sh:4738-4844`                                                                                                                | browser data: temp test profiles only                                        |
| Playwright MCP profile cache leaves                                                                     | 1.76                         | `lib/clean/dev.sh:6683-6711`                                                                                                                | **browser data**, cache leaves only (F8)                                     |
| JetBrains unused caches and old plugins                                                                 | 1.76                         | review rows only (`user.sh:4197-4214`)                                                                                                      | no                                                                           |
| micromamba, Ardia, Baidu Netdisk, Bun 1.4, Coursier/PDM/TypeScript/Rustup kept                          | 1.76                         | RN; 9177f333, 2a60157a, 72210bf8, 0a15b40a, 347c3e14 subj                                                                                   | `~/.local/bin/micromamba` probed only                                        |
| NuGet HTTP/plugin caches (not in the release note)                                                      | 1.76                         | `~/.local/share/NuGet/{http-cache,plugin-cache,v3-cache,plugins-cache}`, removed directly while no dotnet/msbuild/mono runs (1de8c341, src) | `~/.local/share` child, not mise/chezmoi                                     |
| `go clean` with `GOTOOLCHAIN=local`                                                                     | 1.76                         | `lib/clean/dev.sh:1244-1248`                                                                                                                | no                                                                           |
| `MISE_CACHE_DIR` validated; mise cleaned through `mise cache clear`                                     | 1.76                         | `lib/clean/dev.sh:1442-1478`                                                                                                                | not `~/.local/share/mise`                                                    |
| Purge defaults `~/Developer`, `~/.t3/worktrees`; first-run discovery                                    | 1.70                         | `purge_shared.sh:55-75`; `project.sh:39-147`                                                                                                | **`~/WebstormProjects`** via discovery (F6)                                  |

### Also in range (arrives with the upgrade or could interest us)

- Analyze: PgUp/PgDn, 80-column fit, hard-link dedup, `getattrlistbulk` scans, simulator names, mounted volumes in the overview (release notes; V1.65–V1.76).
- `mo status`: key footer, Trash size marked approximate (a57d66ed), memory pressure from the kernel, Bluetooth fix.
- `mo purge --paths` highlights default roots that exist but are not configured (788ae17b, V1.76.0).
- Whitelist: `.DS_Store` and Finder metadata are separate rows; the file gets a format-2 header (dda6c85f). Bun row added, Yarn row removed; Camoufox, Cypress and Docker rows added (`whitelist.sh` diff).
- Ghostty: sudo prompts keep echo on, so the Touch ID dialog gets focus (V1.76.0, I-136). The dotfiles do not manage `pam_tid` (repo grep is empty), so this only matters if Touch ID for sudo is enabled by hand.
- OSC 7501 program status (V1.74.0).
- `mo uninstall --keep-data` (F3).
- Security: `gh api …/security-advisories` returned none (API answer, not proof). No CVE or GHSA in commit messages. Dependency bumps: gopsutil 4.26.9→4.26.10 and purego 0.11.1→0.11.2 (V1.69.0); x/sys 0.49→0.50 (V1.72.0); x/ansi 0.11.9→0.11.10 (V1.75.0)→0.12.0 and purego →0.11.3 (V1.76.0). Safety fixes: I-64 (V1.71.0), I-120, I-143, I-152, I-157, I-158 (V1.76.0).

## 3. Our surface, checked at the candidate tag (V1.76.0)

| item                                                                                                          | still true?                                    | cite                                                                                                                                                                                                                                                                                                                                                                                           |
| ------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `mole clean` empties `~/.Trash`, no Finder confirmation                                                       | yes                                            | `clean_trash` deletes each item with `safe_remove` (`lib/clean/user.sh:42-167`, comment at `:57-61`); called from `clean_user_essentials` (`user.sh:448`). Without Full Disk Access it skips with a warning (`:48-55`).                                                                                                                                                                        |
| Built-in whitelist does not cover the Trash                                                                   | yes                                            | Neither `DEFAULT_WHITELIST_PATTERNS` (`lib/core/base.sh:217-235`) nor the always-merged `SAFETY_WHITELIST_PATTERNS` (`base.sh:250-290`) has a `.Trash` entry                                                                                                                                                                                                                                   |
| `mole clean --whitelist` + `~/.Trash` exempts it                                                              | yes                                            | Early return `is_path_whitelisted "$HOME/.Trash"` (`user.sh:43-45`). Menu row `Trash                                                                                                                                                                                                                                                                                                           | $HOME/.Trash` (`lib/manage/whitelist.sh:181`; same row at `:160@V1.53.0`). File `~/.config/mole/whitelist` (`whitelist.sh:21`; `base.sh:568`). **On this host `~/.config/mole` does not exist, so the Trash is not exempted today.** |
| `MOLE_SKIP_TRASH_CLEANUP=1` also works                                                                        | **no**                                         | Removed in V1.61.0 (654fcef4); see F1                                                                                                                                                                                                                                                                                                                                                          |
| Manual commands exist: `mole`, `clean --dry-run`, `purge --dry-run`, `analyze`, `status`, `clean --whitelist` | yes                                            | Dispatch at `main()` (`mole:331-445`); `show_clean_help` (`lib/core/help.sh:3-14`); purge `--dry-run` (`bin/purge.sh:353`). No subcommand added or removed from V1.64.0 to V1.76.0: the `mole` diff only adds early `completion` dispatch and OSC 7501.                                                                                                                                        |
| `mole analyze` can move selected items to the Trash "on Enter"                                                | yes, but the key wording is imprecise          | Delete/Backspace opens the confirm (`cmd/analyze/update.go:1101`); Enter confirms (`update.go:688-691`; prompt "Move to Trash: … Press Enter to confirm \| ESC cancel", `view.go:458-463`). Enter alone navigates (`update.go:818`). The same flow existed at 1.53.0 (`update.go:916`, `:531@V1.53.0`). Trash route: trash(8), then filesystem, then Finder (`cmd/analyze/delete.go:138-161`). |
| Analyze `--help` "lists only `-json`"                                                                         | partly                                         | Usage lists `--json` and `-h, --help` and says nothing about the Trash (`cmd/analyze/main.go:28-39`; f252aea5, first in V1.54.0). The manual's spelling `-json` is stale; Go flags accept both.                                                                                                                                                                                                |
| `mole status` is the read-only view                                                                           | yes                                            | It runs only read commands through `runCmd`/`cmd.Output()` (`cmd/status/metrics.go:729-737`), including a Finder free-space AppleScript (`metrics_disk.go:487`). It reads the Trash size (`metrics_disk.go:631-661`). Its only write is `~/.config/mole/status_prefs` when a view key is toggled (`prefs.go:28`; `main.go:122`, `:127`). No kill or signal calls.                              |
| `--dry-run` variants cannot touch data                                                                        | yes for user data; they write mole's own files | `clean --dry-run` writes `~/.config/mole/clean-list.txt` (`bin/clean.sh:50`, `:112-119`). A first `purge --dry-run` writes `~/.config/mole/purge_paths` (F6).                                                                                                                                                                                                                                  |
| Purge default scan paths                                                                                      | changed                                        | `~/Developer` and `~/.t3/worktrees` added (V1.70.0). First-run `$HOME/*/` discovery would add `~/WebstormProjects` (F6)                                                                                                                                                                                                                                                                        |
| Uninstall does not list `~/.claude` (or `~/.local/share/claude`, `~/.cache/claude`) for Claude.app            | yes                                            | F4                                                                                                                                                                                                                                                                                                                                                                                             |
| Never-touch list: `~/.config/chezmoi/key.txt`, `~/.local/share/chezmoi`                                       | not referenced                                 | `git grep -i 'chezmoi\|key.txt' V1.76.0 -- lib bin mole cmd` is empty. `~/.config`, `~/.local/share` and `~/.local/bin` roots are protected (`app_protection.sh:374-391`; `dev.sh:1541-1563`).                                                                                                                                                                                                 |
| `~/.local/share/mise`                                                                                         | not a target                                   | mise cleanup is `mise cache clear` on `mise cache path` (default `~/Library/Caches/mise`) (`dev.sh:1442-1478`)                                                                                                                                                                                                                                                                                 |
| `~/.cache/uv`, Homebrew caches, Docker, simulators, browser data                                              | touched by design                              | F11, F9, F2, F13, F8. Chrome/Brave/Chromium caches wait while the browser runs (V1.67.0, V1.75.0).                                                                                                                                                                                                                                                                                             |
| Files mole writes under `~/.config/mole`                                                                      | listed                                         | `whitelist`, `whitelist_optimize` (legacy `whitelist_checks`) (`whitelist.sh:21-23`); `purge_paths` (`project.sh:25`); `status_prefs`; `clean-list.txt`; `install_channel` (non-brew only, `update.sh:813-833`). Outside it: `~/.cache/mole/*` and `~/Library/Logs/mole/{mole,operations,deletions}.log` (`lib/core/log.sh:24-26`). Host: `~/.config/mole` absent.                             |
| `mo` alias                                                                                                    | unchanged                                      | Formula symlinks `mo` to `mole`; completions register both (`bin/completion.sh:386`, `:390`, `:440`)                                                                                                                                                                                                                                                                                           |
| Go toolchain vs host go 1.27.4                                                                                | OK                                             | `go.mod` has `go 1.26.0` and `toolchain go1.26.10` at every tag V1.64.0..V1.76.0 (V1.53.0/V1.54.0: `go 1.25.0`)                                                                                                                                                                                                                                                                                |

## 4. Formula (homebrew-core `Formula/m/mole.rb`)

|                     | installed Intel 1.53.0 (`.brew/mole.rb`)                                                                                           | work Mac 1.54.0 (4326223f31)                                      | candidate 1.76.0 (d61df65bf9 → HEAD a79e2f8a14)                                                                                    |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| deps                | `go => :build`, `:macos`                                                                                                           | same                                                              | same. `[:build, :no_linkage]` came in 33f5bdf429 (2026-11-12) and was reverted in a79e2f8a14 (2026-12-05)                          |
| build               | `deny_network_access!` + `def fetch; go mod download` (885b34105b, 2026-09-04)                                                     | same                                                              | same                                                                                                                               |
| layout              | `inreplace "mole" SCRIPT_DIR→libexec`; `bin.install "mole"`                                                                        | same                                                              | `libexec.install "mole","bin","lib"`; `bin.install_symlink libexec/"mole"` (changed at 1.55.0)                                     |
| binaries            | `bin/mole`, `bin/mo` (symlink); `libexec/bin/{analyze-go,status-go,*.sh}`; `libexec/lib/**`                                        | same                                                              | same names; `bin/mole` is now a symlink                                                                                            |
| completions         | bash `etc/bash_completion.d/mole`, zsh `_mole`, fish `mole.fish` (`generate_completions_from_executable(bin/"mole","completion")`) | same                                                              | same                                                                                                                               |
| test                | `--version`; `clean --dry-run` matches "Dry run complete"                                                                          | adds `ENV["DEVELOPER_DIR"]="/Library/Developer/CommandLineTools"` | same as 1.54.0                                                                                                                     |
| bottles             | built from source; at release, bottles were arm64_tahoe/sequoia/sonoma + **sonoma (x86_64)**; x86_64 dropped at 885b34105b         | arm64_golden_gate/tahoe/sequoia (arm64_sonoma dropped)            | arm64_golden_gate (macOS 27, per `macos_version.rb:22`), arm64_tahoe, arm64_sequoia, plus `manifest_sha256`. **No x86_64 bottle.** |
| caveats / livecheck | none; livecheck regex skips `-windows`/`-linux` tags; `no_autobump! :bumped_by_upstream`                                           | same                                                              | same                                                                                                                               |

- Intel builds from source:
    - Upstream needs Go ≥ 1.26.0; host go 1.27.4 qualifies.
    - The sandbox (`deny_network_access!`) blocks any toolchain fetch, and `toolchain go1.26.10` is older than the host Go anyway.
    - With no-linkage reverted, Homebrew will likely upgrade go 1.27.4 → 1.27.5 before building. This is an inference from the 33f5bdf429 commit message ("lets Homebrew reuse an outdated installed Go"). go has no BREW_VERSIONS row.
- `brew info mole` analytics: build-error 330 in 30 days (formula-wide, no per-arch breakdown).
- Upstream prebuilt assets on every release V1.65.0..V1.76.0: `analyze-darwin-{amd64,arm64}`, `status-darwin-{amd64,arm64}`, `binaries-darwin-{amd64,arm64}.tar.gz`, `SHA256SUMS`. The formula ignores them and deletes `bin/*-go` before building.
- Snapshot note: HEAD serves 1.76.0 only. Installing 1.75.0 would need the formula at 53351e8f9a from a local tap or extract.

## 5. Open questions for the owner

1. Which version to freeze: 1.75.0 (snapshot) or 1.76.0? 1.76.0 adds the uninstall default flip (F3), case-folded `~/.claude` protection (I-158), the purge guards (F6), `GOTOOLCHAIN=local` (F10), the 120 s brew cleanup and Playwright MCP cache cleaning (F8). homebrew-core serves only 1.76.0.
    - 1.75.0
    - 1.76.0

    Recommended: 1.76.0

2. Docker prune on `mole clean` (F2): document it in the manual, or have the manual also tell you to tick the Docker whitelist row?
    - Document only
    - Document and whitelist
    - Ignore

    Recommended: Document only

3. `MOLE_SKIP_TRASH_CLEANUP` (F1): remove the sentence from the manual and rename it in the spec scenario through this change's delta?
    - Yes
    - Manual only

    Recommended: Yes

4. Add a manual line "ignore mole's update notice; do not run `mo update`" (F7)?
    - Yes
    - No

    Recommended: Yes

5. Purge (F6): state that the first `mole purge`, dry run included, writes `~/.config/mole/purge_paths` with the discovered roots (`~/WebstormProjects` here)? Fix the analyze wording too (Delete/⌫ then Enter; `--json`)?
    - Both
    - Analyze wording only
    - Neither

    Recommended: Both

6. Work Mac (F12): treat the AWS CLI cache wipe in 1.54.0 as a reason to upgrade it in this cycle? This depends on whether awsesh relies on `~/.aws/cli/cache`, which I did not verify.
    - Upgrade now
    - Next cycle

    Recommended: Upgrade now
