# mole 1.54.0 → 1.64.0: upstream review (brew update 2026-12, group 11 "Utilities")

Read-only review, 2026-12-09. This is slice A, tags V1.54.0–V1.64.0 (13 releases); slice B (V1.65.0–V1.76.0) and the formula are in `mole-1.65.0-1.76.0.md`. The Intel personal Mac runs 1.53.0 from homebrew-core, built from source with go as the build dependency and pinned (`brew list --pinned`). The work Mac runs 1.54.0 from a bottle, so it already has every V1.54.0 item. The snapshot candidate is 1.75.0 (Beads `agentic-task-3x6d.24`, snapshot 2026-12-04) and the current candidate is 1.76.0 (`brew info mole`, 2026-12-09). Every tag in this slice predates the snapshot, so no item here is past the snapshot.

Sources:

- **Release bodies.** All 13 bodies, read in full with `gh release view VX --repo tw93/Mole`. The English changelog was read for every release. The Chinese section mirrors it; I compared the two for V1.54.0–V1.57.0.
- **Source.** A full clone of tw93/Mole sits at `/private/tmp/claude-501/s/564752149360/scratchpad/mole-src-1/Mole`. From it:
    - every commit subject per tag range: 768 commits from V1.53.0 to V1.64.0;
    - the bodies of every commit cited below;
    - the source at V1.53.0 and V1.64.0 (and at intermediate tags where a cite says so);
    - `go.mod` at all 14 tags.
- **Advisories.** `gh api repos/tw93/Mole/security-advisories` returned nothing.
- **Homebrew.** `Formula#eligible_kegs_for_cleanup` in the host's Homebrew, read-only.
- **Host checks (read-only).**
    - `ls ~/.config/mole`: absent.
    - `~/.cache/mole` holds `brew_last_cleanup`, `update_message` and app caches.
    - `~/Library/Logs/mole` holds `operations.log`, `deletions.log`, `mole.log`.
    - `/usr/local/var/log`: empty.
    - `ls -A ~/.Trash` exits 0 from this terminal.
    - Lockfiles in the top-level repos under `~/WebstormProjects`: 3 `bun.lock`, 4 `pnpm-lock.yaml`.

Cites use `file:line@tag` in the Mole repo; bare line numbers are @V1.64.0. "Release note only" means I checked the claim against the release body, not against the source.

## 1. Per-release table

| Version | Date (UTC) | What I read                 | Findings for us                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| ------- | ---------- | --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| V1.54.0 | 2026-09-13 | body (10 items), 97 commits | Purge keeps authored or Git-tracked artifacts; unattended purge needs `--yes` (F8). Leaked Playwright browsers are stopped and stale temp profiles deleted (F14). XCTestDevices clones are removed per clone; unused simulator runtimes get a review row (F15). `mo analyze --help` has real text (F20). Mole refuses to run under sudo (F22). `mo update` relinks stale brew launchers (F4). Calendar cache is kept. Feishu/WeChat/Codex crash caches: release note only.              |
| V1.55.0 | 2026-09-20 | body (5), 39 commits        | `go 1.26.0` (F23). In-flight `brew fetch` downloads and Homebrew locks are kept (9ccbe592). `mo` works through a symlink (bdb0a197); the formula's `bin/mo` is unchanged. Notion cache: release note only.                                                                                                                                                                                                                                                                              |
| V1.56.0 | 2026-09-25 | body (6), 55 commits        | `brew cleanup --prune=30` loses its 50 MB gate; the dry run lists each version it would remove (F5). Optimize stops rebuilding LaunchServices (825093b7) and only reports broken LaunchAgents instead of deleting them (1b9978eb). Gemini state is kept. Brave Nightly: release note only.                                                                                                                                                                                              |
| V1.56.1 | 2026-09-28 | body (6), 40 commits        | Review-only rows for mise installs, the Hugging Face cache, Android and Gradle (F13). Installer-file cleanup is hardened. `mo analyze --json` gains `scan_status`. Status retry spacing.                                                                                                                                                                                                                                                                                                |
| V1.57.0 | 2026-10-03 | body (8), 46 commits        | renv moves into the hard safety whitelist (d2f16f8a; `base.sh` SAFETY list@V1.64.0). Review rows for FVM and agent worktrees (F11). VS Code/Cursor VSIX caches are cleaned again. History keeps concurrent runs apart.                                                                                                                                                                                                                                                                  |
| V1.58.0 | 2026-10-05 | body (6), 39 commits        | Performance work. Core ML review row (42b7b8d4). Mole refuses an unreadable cwd (170964ac). Nothing for us.                                                                                                                                                                                                                                                                                                                                                                             |
| V1.59.0 | 2026-10-10 | body (11), 149 commits      | Update check after every interactive command, once a day, no opt-out (F4). The dry run previews every Trash item the real run empties (F3). Project caches tracked by Git or holding a repo are kept (F7). The whitelist header now states that a saved file replaces the defaults (F2). `brew autoremove` candidates are listed on one line and not run (8058a013). The DNS flush is skipped under a VPN. Nix install support.                                                         |
| V1.59.1 | 2026-10-10 | body (3), 6 commits         | Without Full Disk Access, the Trash is skipped with a printed line (F3).                                                                                                                                                                                                                                                                                                                                                                                                                |
| V1.60.0 | 2026-10-15 | body (12), 85 commits       | Uninstall keeps personal data by default (F9). Exact Claude-3p folders (F9). The configuration-reference scan reads `~/.zshrc` and `~/.claude/settings.json` without editing them (F10). Old Codex daemon releases are pruned (F12). Old Homebrew service logs are removed (F6). An unreadable whitelist stops clean, purge and optimize (F2). Apple TV IPSW and visionOS DeviceSupport are cleaned (F15). `mo --version` shows the HEAD commit. Purge skips online-only cloud folders. |
| V1.61.0 | 2026-10-16 | body (10), 42 commits       | **`MOLE_SKIP_TRASH_CLEANUP` is removed (F1, breaking for the manual).** The operation log covers every change (F24). BSD tools are called by absolute path (F22). Old agent-browser Chrome builds are removed (F16). macOS/xrOS DeviceSupport is pruned (F15). simctl waits for Xcode first-launch setup.                                                                                                                                                                               |
| V1.62.0 | 2026-10-21 | body (10), 92 commits       | New `mo slim`, Apple Silicon only (F17). The Mole agent skill and Claude/Codex plugin (F18). `mo uninstall --with-data` (F9). `--external` keeps the volume's Trash. `mo remove` strips completion lines. Update falls back to git tags; `/usr/bin/git` is never run without the Command Line Tools (CLT). Every real uninstall needs an interactive confirmation.                                                                                                                      |
| V1.63.0 | 2026-10-24 | body (8), 55 commits        | `toolchain go1.26.10` (F23). FDA detection reads protected paths (F3). `mo optimize -n`. Conductor review row. PAM override env vars are test-only (F22). `mo slim` scans subfolders.                                                                                                                                                                                                                                                                                                   |
| V1.64.0 | 2026-10-25 | body (6), 23 commits        | `node_modules` is kept unless an npm/pnpm/yarn lock record proves it can be restored; `bun.lock` is not recognised (F8). Native-host manifests and name-derived Caches leaves are verified by ownership (F9). `mo slim` honours signatures. Battery health stays unknown when unreadable.                                                                                                                                                                                               |

## 2. Findings

### F1. `MOLE_SKIP_TRASH_CLEANUP` removed

- **Class:** breaking (documentation only; we do not set it).
- **Lands in:** dotfiles, in `docs/manual.html` (warn box "mole clean empties ~/.Trash") and `openspec/specs/mole-install/spec.md` (requirement "mole does not empty the Trash", scenario "Behaviour is documented if not suppressed").
- **Evidence:**
    - Commit 654fcef4 ("hard-code undocumented tuning env var defaults"), first in V1.61.0. Its message: "the whitelist Trash row is the supported way to keep it".
    - `lib/clean/user.sh:311@V1.60.0` still gates `clean_trash` on the variable. `lib/clean/user.sh:311@V1.61.0` and `:309@V1.64.0` call `clean_trash` unconditionally.
    - Upstream added a guard that fails if the name is read again: `tests/optimize_perf_diagnosis.bats:186@V1.64.0`.
    - Release note V1.61.0 #10.
    - The same commit drops 11 other tuning variables; none of them is ours.
- **What we would do:**
    - Delete the manual's parenthetical about the env var.
    - Reword the spec scenario to say the whitelist Trash row is the only opt-out.
    - It must land together with the upgrade. At 1.53.0 and 1.54.0 the variable still works, so the manual is correct today.

### F2. The Trash opt-out is a whitelist row, and a saved file replaces the defaults

- **Class:** candidate (manual wording). The semantics did not change in the range.
- **Lands in:** `docs/manual.html`, and optionally the spec scenario "Trash survives a clean".
- **Evidence:**
    - The "Trash" row exists at both tags: `lib/manage/whitelist.sh:160@V1.53.0`, `:163@V1.64.0` (`Trash|$HOME/.Trash|system_cache`).
    - `clean_trash` returns early when the path is whitelisted: `lib/clean/user.sh:40-43@V1.64.0`.
    - An existing user file replaces `DEFAULT_WHITELIST_PATTERNS` at both tags: `lib/core/base.sh:408@V1.53.0`, `:525,540@V1.64.0`. Only the SAFETY list is always merged.
    - The defaults include `~/Library/Caches/JetBrains*`, `~/Library/Application Support/JetBrains*`, `~/Library/Mobile Documents*`, `~/Library/Caches/ms-playwright*`, Gradle and Ollama (`base.sh` `DEFAULT_WHITELIST_PATTERNS` at both tags).
    - The `mo clean --whitelist` TUI preselects the defaults when no file exists (`lib/manage/whitelist.sh` `load_whitelist`, `:206-250@V1.64.0`). On save it writes the ticked inventory rows plus every other current pattern (`custom_patterns`, `:395-415`; `save_whitelist_patterns`, `:491-505`), so saving through the TUI keeps the defaults.
    - Why losing a default matters: `clean_user_essentials` sweeps every child of `~/Library/Caches` (SAFETY comment, `lib/core/base.sh:200-203@V1.64.0`). The JetBrains, ms-playwright, tealdeer and Surge cache defaults are the only thing protecting those caches. `~/Library/Mobile Documents*` is a default too, but I found no clean step that reaches it; purge skips it with its own hard-coded rule (`purge_shared.sh:139`).
    - V1.59.0 put this in the file header (408f9b6c, `whitelist.sh:53@V1.64.0`). Upstream's agent doc says not to create the file by hand (`skills/mole/references/macos.md:131-141@V1.64.0`).
    - V1.60.0 (c19e2d10, 9d8ddaac): an unreadable whitelist now stops clean, purge and optimize.
- **What we would do:** change "add `~/.Trash`" to "tick the Trash row in `mole clean --whitelist`". Hand-writing `~/.config/mole/whitelist` drops the optional defaults, and with them the protection of the JetBrains and Playwright caches. On this host `~/.config/mole` does not exist, so the Trash is not exempted here.

### F3. The Trash empties only with Full Disk Access; the dry run shows it

- **Class:** nothing to do. The manual claim holds on this host.
- **Lands in:** —, or a one-line nuance in `docs/manual.html`.
- **Evidence:**
    - V1.59.1 (93a22eee): without FDA, `ls -A ~/.Trash` fails and clean prints "Trash · skipped, grant Full Disk Access to your terminal" (`lib/clean/user.sh:46-53@V1.64.0`). At V1.53.0 the count read 0 and the Trash was skipped silently (`user.sh:48-50@V1.53.0`).
    - V1.63.0 ff140e4d tightens FDA detection.
    - V1.59.0 0518facf: `--dry-run` applies the same final predicate as the real run and prints "Trash · would empty, N items".
    - From this terminal, `ls -A ~/.Trash` exits 0, so `mole clean` would empty it.
- **What we would do:** optionally add "(needs Full Disk Access; `--dry-run` shows a Trash row when it would empty it)".

### F4. Update check after every interactive command; the notice conflicts with the freeze

- **Class:** candidate.
- **Lands in:** `docs/manual.html` (mole section) or —.
- **Evidence:**
    - At V1.53.0, `check_for_updates` ran only from the bare menu (`mole:307@V1.53.0`). It queried `api.github.com/repos/tw93/mole/releases/latest`, then `raw.githubusercontent.com/.../main/mole`, then the local `brew outdated` (`update.sh:538-552,597-620@V1.53.0`).
    - Since V1.59.0 (b9c36ac0), `run_mole_command` calls it before every TTY subcommand, `status` and `analyze` included (`lib/manage/update.sh:980-1003@V1.64.0`).
    - It skips non-TTY, `--json`, `--watch`, `--help`, `--version` and `--list` (`:986-988`).
    - Throttle: one success per day, one hour after an unknown result, state in `~/.cache/mole/version_check` (`:925-975`).
    - For a Homebrew install it fetches `https://formulae.brew.sh/api/formula/mole.json` (`:657-664`).
    - No env var disables it: the full `MO_*/MOLE_*` name list at V1.64.0 has none.
    - The notice says "run mo update". For Homebrew that runs `brew update`, then `brew upgrade mole`, then `brew link --overwrite mole` if a launcher is stale (`lib/core/common.sh:102-124,127-210@V1.64.0`; heal added in V1.54.0, 63ea5b38).
    - On the pinned formula, `brew upgrade` prints `ofail "Not upgrading N pinned package"` and exits non-zero (host Homebrew `cmd/upgrade.rb:447-490`). But `brew update` has already run by then and refreshed the taps; that refresh is the real conflict with the freeze.
- **What we would do:** if the owner wants, add one line to the manual: "ignore the in-app update notice; mole is upgraded by the brew freeze cycle". No network opt-out exists.

### F5. `mole clean` runs `brew cleanup --prune=30` every 7 days whatever the cache size

- **Class:** nothing to do (the freeze is unaffected). Whether to whitelist Homebrew on Intel is a candidate.
- **Lands in:** — / host config.
- **Evidence:**
    - V1.53.0 skipped cleanup when `~/Library/Caches/Homebrew` was under 51200 KB (`lib/clean/brew.sh:250-258@V1.53.0`). V1.56.0 (655f4316) removed the gate (`brew.sh:344-356@V1.64.0`). The 7-day stamp is `~/.cache/mole/brew_last_cleanup`, which already exists on this host.
    - Homebrew skips linked and pinned kegs (`Formula#eligible_kegs_for_cleanup`, host Homebrew), and Mole snapshots and restores active links around the call. Frozen versions therefore survive. Downloads older than 30 days, which on the Tier 3 Intel host include source tarballs, are pruned.
    - Ticking "Homebrew downloaded packages" (`whitelist.sh:140@V1.64.0`, pattern `…/Homebrew/*`) parent-matches `is_path_whitelisted "$HOME/Library/Caches/Homebrew"` (`lib/core/app_protection.sh:668-710@V1.64.0`). That skips the whole Homebrew step (`brew.sh:301,338`).
    - V1.59.0 (8058a013) lists `brew autoremove` candidates without running them. `mo uninstall` of a cask still runs `brew autoremove` in the background; that predates the range (`lib/uninstall/batch.sh:2684-2691@V1.53.0`, `:3493-3500@V1.64.0`).
- **What we would do:** nothing, unless the owner wants to keep source tarballs on Intel (then tick the Homebrew row).

### F6. New target: `$(brew --prefix)/var/log`

- **Class:** nothing to do.
- **Lands in:** —.
- **Evidence:** V1.60.0, 68216e8f. Only log-shaped, user-owned, single-link files that are old and not held open, at most one level deep (`lib/clean/brew.sh:415-600@V1.64.0`). `/usr/local/var/log` is empty on Intel.
- **What we would do:** —.

### F7. Project caches under `~/WebstormProjects` (clean, not purge)

- **Class:** nothing to do (safer).
- **Lands in:** —.
- **Evidence:**
    - At both tags, `clean_project_caches` discovers every `$HOME/*/` that has project indicators, which includes `~/WebstormProjects` (`lib/clean/caches.sh:179@V1.53.0`, `:256@V1.64.0`).
    - It removes `.next/cache`, `__pycache__` (only those holding `.pyc`/`.pyo`) and `.dart_tool`. It prunes `node_modules`, `.git` and others (`:373-395@V1.64.0`).
    - V1.59.0 (d929d156, 2e9d6da6, a5ba6e79) keeps caches that Git tracks or that hold a nested repository.
- **What we would do:** —.

### F8. Purge and `node_modules`

- **Class:** nothing to do (safer). The manual row `mole purge --dry-run` stays valid.
- **Lands in:** —.
- **Evidence:**
    - V1.54.0 (6e70669f) keeps artifacts with authored content or Git-tracked files (`lib/clean/project.sh:501-527@V1.64.0`). Unattended purge needs `--yes` (`bin/purge.sh:320,350@V1.64.0`).
    - V1.60.0 (77050616) skips online-only cloud folders.
    - V1.64.0 (52c5a7fa) protects a `node_modules` in three cases (`project.sh:536-600,604-613@V1.64.0`):
        - no npm, pnpm or yarn lockfile/install-record pair exists;
        - any file is newer than the record;
        - a process has its cwd in the project, or a probe is incomplete.
    - `bun.lock` is not in the pair list, so bun repos' `node_modules` are always kept. pnpm repos stay purgeable when idle.
    - The default roots did not change in the range; they include `~/.claude/worktrees` and `~/.codex/worktrees` (`lib/clean/purge_shared.sh:62-73` at both tags). `~/WebstormProjects` is reached through the `$HOME/*/` discovery.
- **What we would do:** —.

### F9. Uninstall: `~/.claude` regression watch, personal data, `~/.config`

- **Class:** nothing to do. No regression.
- **Lands in:** —.
- **Evidence:**
    - The #993 guard for `~/.claude` is still at `lib/core/app_protection.sh:1006@V1.64.0`.
    - V1.60.0 (81c12fd3) adds two exact paths for Claude Desktop: `~/Library/Application Support/Claude-3p` and `~/Library/Logs/Claude-3p`. The comment excludes `~/.claude` and `~/.local/share/claude` (`:1928-1938`).
    - V1.64.0 (797a484c) reintroduces name-derived candidates, limited to Caches leaves: `~/Library/Caches/{SentryCrash,KSCrash}/$app_name` and `$name-updater` under `~/Library/Caches` and `~/Library/Application Support/Caches` (`:1328-1340`). It also adds bundle-id leaves (`:1309-1311`).
    - Native-messaging manifests are removed only when the manifest `path` is inside the `.app` being uninstalled (`:1053-1090,1620-1645`). On this host, Chrome's `com.anthropic.claude_code_browser_extension.json` points to `~/.claude/chrome/chrome-native-host`, so no uninstall matches it. `com.anthropic.claude_browser_extension.json` points into `/Applications/Claude.app`, so an uninstall of Claude.app removes it, as intended.
    - Name-derived `~/.config/$name`, `~/.local/share/$name` and `~/.cache/$name` candidates predate the range (`app_protection.sh:1015,1104-1106,1125@V1.53.0`).
    - Since V1.60.0 (eb21fff1), everything outside `~/Library/Caches` and `~/Library/Logs` counts as personal data and is unselected by default (`lib/uninstall/review.sh:4-14,62-95@V1.64.0`).
    - V1.62.0 `--with-data` (0db7ac9d) preselects all of it, except browser profiles, App Group containers and game libraries.
- **What we would do:** nothing now. If the manual ever documents uninstall, warn against `--with-data` for apps whose `~/.config` is chezmoi-managed (Ghostty, for example).

### F10. Configuration-reference scan after uninstall

- **Class:** nothing to do.
- **Lands in:** —.
- **Evidence:** V1.60.0 eb21fff1; fish added in V1.62.0 (ee2339d4).
    - It reads, without editing:
        - shell files: `~/.zshrc`, `~/.zprofile`, `~/.zshenv`, `~/.bashrc`, `~/.bash_profile`, `~/.profile` and the fish config;
        - agent files: `~/.claude/settings.json`, `~/.claude.json`, `~/.codex/{hooks.json,config.toml}`, `~/.cursor/*` and `~/.gemini/settings.json`.
    - It prints `file:line` only (`lib/uninstall/config_refs.sh:1-60@V1.64.0`).
- **What we would do:** —.

### F11. Agent worktree review rows

- **Class:** nothing to do.
- **Lands in:** —.
- **Evidence:**
    - V1.57.0 d67d6d8a and V1.59.0 b5aa8545 size two kinds of folder and report those of 1 GB or more, without deleting (`lib/clean/user.sh:2948-3040@V1.64.0`):
        - `~/.codex/worktrees`;
        - `<project>/.claude/worktrees` found up to depth 6 under `~/code`, `~/Code`, `~/dev`, `~/Projects`, `~/GitHub`, `~/Workspace`, `~/Repos`, `~/Development`, `~/www` and `~/src`.
    - `~/WebstormProjects` is not one of those roots, and none of the roots exist on Intel.
- **What we would do:** —.

### F12. Codex daemon releases pruned

- **Class:** nothing to do.
- **Lands in:** —.
- **Evidence:**
    - V1.60.0 590b5ee8 keeps the current release under Codex's install lock and skips when `install.lock.d` exists (`lib/clean/dev.sh:4850-4900@V1.64.0`).
    - `~/.codex/packages/app-server-daemon/releases` exists on Intel.
    - `~/.codex` is not chezmoi-managed: the repo has no `dot_codex`.
- **What we would do:** —.

### F13. Review-only rows (never deleted)

- **Class:** nothing to do.
- **Lands in:** —.
- **Evidence:**
    - V1.56.1 (528effd1) reports through `_report_large_or_stop`:
        - mise, one row per tool under `~/.local/share/mise/installs/*`;
        - the Hugging Face cache;
        - Android and Gradle.
    - Cites: `lib/clean/user.sh:3568-3577@V1.64.0`. `~/.local/share/mise` is only measured.
    - Later releases add FVM (V1.57.0), Core ML (V1.58.0) and Conductor (V1.63.0).
    - Docker and OrbStack data stay report-only (`user.sh:3089-3110`).
- **What we would do:** —.

### F14. Leaked automation browsers

- **Class:** nothing to do.
- **Lands in:** —.
- **Evidence:** V1.54.0 acddcc36, 63925472 and 65871320 (`lib/clean/dev.sh:3919-4035@V1.64.0`).
    - Clean stops Chrome roots that meet all of: ppid 1, running at least 1 h, and `playwright_chromiumdev_profile` in argv. The identity is rechecked before TERM and KILL.
    - It deletes `$DARWIN_USER_TEMP_DIR/playwright_chromiumdev_profile-*` folders that are at least 2 h old and that no process references.
    - A browser launched by a live MCP server has a live parent, so it does not match.
    - The chrome-devtools-mcp cache step predates the range; it skips while the server runs (`dev.sh:5514`).
    - The commit message says "older than a day", but the code's threshold is 1 h.
- **What we would do:** —.

### F15. Xcode and simulator data (work Mac)

- **Class:** nothing to do.
- **Lands in:** —.
- **Evidence:**
    - Deleted automatically:
        - Old DeviceSupport versions, keeping the newest ones; macOS, xrOS and visionOS were added (d9329649 in V1.60.0, 17c74457 in V1.61.0; `lib/clean/dev.sh:2947-2952@V1.64.0`).
        - XCTestDevices clones, one at a time (65c16250, V1.54.0; `:1834-1885`).
        - Cached IPSW, now including Apple TV (eebb7ec2, V1.60.0; `user.sh:2806`).
    - Review-only: unused simulator runtimes (ebb576eb, V1.54.0).
    - simctl stays untouched until Xcode first-launch setup is done (a0cf037c, V1.61.0).
- **What we would do:** —.

### F16. Browser data

- **Class:** nothing to do.
- **Lands in:** —.
- **Evidence:**
    - Caches and signing clones only. Clones: cb727aef (V1.59.0); Helium 46b6d321 (V1.62.0, `user.sh:2118-2121`).
    - WeChat web-profile caches: d8ad7973 (`app_caches.sh:690-771`).
    - Old agent-browser Chrome builds under `~/.agent-browser/browsers`: 00fd9e09, V1.61.0. The folder is absent on Intel.
    - Brave Nightly: release note only.
    - Profiles are not targeted. Uninstall holds browser profiles back even with `--with-data` (`review.sh:23-60`).
- **What we would do:** —.

### F17. `mo slim` (new subcommand, V1.62.0)

- **Class:** candidate (work Mac only).
- **Lands in:** the tool / `docs/manual.html`.
- **Evidence:**
    - a6be7507 and 923ed317. Gated on `hw.optional.arm64` (`bin/slim.sh:85-91@V1.64.0`), so it does nothing on Intel.
    - It rewrites apps you own without their x86_64 slices, after codesign and Gatekeeper checks, and moves the original to the Trash (`slim.sh:3-5,60-62`).
    - Listed in `MOLE_COMMANDS` (`lib/core/commands.sh:13@V1.64.0`). It is the only new or renamed subcommand in the range.
- **What we would do:** nothing by default. The originals land in the Trash, so a later `mole clean` without the Trash row deletes them (F1–F3).

### F18. Mole agent skill and Claude/Codex plugin (V1.62.0)

- **Class:** candidate.
- **Lands in:** dotfiles (Claude plugins or skills, `openspec/specs/mole-install/spec.md`) if adopted.
- **Evidence:**
    - e24e9999, 1030ddc5 and f520679d add `skills/mole/SKILL.md`, `plugins/mole/.claude-plugin/plugin.json` and `.claude-plugin/marketplace.json@V1.64.0`.
    - The skill allows agents to run `--dry-run`, `--json` and `history` freely, and to run `mo clean`/`mo optimize` after consent given in chat (`SKILL.md` §2).
    - Its doc confirms the Trash and whitelist behaviour (`references/macos.md:81-83`).
    - Upstream installs it with `npx skills add …` or `/plugin marketplace add tw93/Mole` (README:52-58).
- **What we would do:** not adopt. It conflicts with the spec requirement "mole is invoked only on demand … initiated explicitly by the user typing mole".

### F19. Flags on surface commands

- **Class:** nothing to do.
- **Lands in:** —.
- **Evidence:**
    - Nothing renamed or removed. The `MOLE_COMMANDS` diff from V1.53.0 to V1.64.0 adds only `slim`.
    - New flags:
        - `mo purge --yes` (V1.54.0);
        - `mo uninstall --with-data` (V1.62.0);
        - `mo optimize -n` (V1.63.0; `lib/core/help.sh` diff).
    - `mo` is identical at both tags (`mo` `exec`s `mole`).
- **What we would do:** —.

### F20. Analyze still deletes; its help still hides it

- **Class:** nothing to do. Optional one-word manual fix.
- **Lands in:** `docs/manual.html`.
- **Evidence:**
    - Delete or backspace arms the confirmation, and Enter moves the selection to the Trash (`cmd/analyze/update.go:1029,639@V1.64.0`; `/usr/bin/trash` in `delete.go:36`).
    - The help lists `--json` and `-h, --help` only (`cmd/analyze/main.go:28-40@V1.64.0`; real help since f252aea5 in V1.54.0).
    - V1.61.0 logs Analyze Trash moves in `operations.log` (16d1bdc9).
- **What we would do:** the manual says "lists only `-json`"; change it to `--json`.

### F21. Status stays read-only

- **Class:** nothing to do.
- **Lands in:** —.
- **Evidence:** `cmd/status` at V1.64.0 has no remove, kill or Trash-write calls (grep). It only reads the Trash size (`metrics.go:458`). The one new side effect is F4's background check.
- **What we would do:** —.

### F22. Security and hardening (no CVE/GHSA)

- **Class:** nothing to do.
- **Lands in:** —.
- **Evidence:**
    - No advisories.
    - Refuses to run under sudo: fea77925 and 6e70669f, V1.54.0 (`mole:10-13@V1.64.0`, `bin/*.sh`).
    - History entries cannot be forged through filenames: e83965b4, V1.59.0.
    - BSD `stat`/`find`/`date`/`sysctl` are called by absolute path: d7e9f6fc and c0705ac0, V1.61.0; b03c0f54, V1.63.0. `BREW_PACKAGES` has no coreutils, findutils or grep.
    - `MOLE_TEST_TRASH_DIR` is honoured only in test mode: e51c32ae, V1.62.0.
    - `MOLE_PAM_SUDO_FILE` is test-only: 7b14de80, V1.63.0.
    - `install.sh` no longer uninstalls a Homebrew Mole: 49a138cd, V1.62.0.
    - Go dependencies, via Dependabot, with no advisory cited: `golang.org/x/sys` 0.47.0 → 0.49.0, `gopsutil/v4` 4.26.7 → 4.26.9, `charmbracelet/x/ansi` 0.11.4 → 0.11.9.
- **What we would do:** —.

### F23. Go toolchain

- **Class:** nothing to do.
- **Lands in:** —.
- **Evidence:** `go.mod` changes:
    - `go 1.25.0` up to V1.54.0;
    - `go 1.26.0` from V1.55.0, through 734692e5 (`x/sys` 0.48.0);
    - `toolchain go1.26.10` from V1.63.0, through b60a47fb (release binaries).

    Intel has go 1.27.4, which is newer than both, so the local toolchain builds and nothing is downloaded.

- **What we would do:** —.

### F24. Operation log and `mole history`

- **Class:** candidate (manual row).
- **Lands in:** `docs/manual.html`.
- **Evidence:**
    - `mo history` predates the range (`bin/history.sh`, e3513545).
    - V1.61.0 b4e27dae records dry runs, refusals, Analyze moves, Homebrew and login-item changes. 9b369c41 keeps the logs on `mo remove`.
    - `MO_NO_OPLOG=1` disables the log (README.md:153@V1.64.0; the name is read in `lib`).
    - `~/Library/Logs/mole/operations.log` exists on Intel.
- **What we would do:** optionally add `mole history` ("what did mole delete?") to the manual table.

## 3. Our surface, checked at the candidate tag (slice A: V1.64.0)

- **Package list.** `BREW_PACKAGES` "mole" (homebrew-core) still applies; the binaries `mole` and `mo` are unchanged. The formula is covered in `mole-1.65.0-1.76.0.md`.
- **Freeze 1.53.0.** Still applies. Since V1.59.0 an "Update … available, run mo update" notice follows interactive commands (F4).
- **`mole` launches the TUI menu.** Still true (`mole:420-423@V1.64.0`).
- **`mole clean --dry-run` previews without deleting.** Still true (`lib/core/help.sh` `show_clean_help`). Since V1.56.0 it also lists brew cleanup versions (F5); since V1.59.0, every Trash item (F3).
- **`mole purge --dry-run`.** Still true (`bin/purge.sh:318`). From V1.64.0, bun repos' `node_modules` are never candidates (F8).
- **`mole analyze` can move items to the Trash on Enter.** Still true (F20). The help shows `--json`, not `-json`.
- **`mole status` is read-only.** Still true (F21), apart from the background update check since V1.59.0.
- **`mole clean --whitelist` manages protected paths.** Still true (`help.sh`; file `~/.config/mole/whitelist`, `whitelist.sh:21`).
- **"mole clean empties ~/.Trash, no Finder confirmation".** Still true (`user.sh:40-133`). Since V1.59.1 it is skipped, with a message, when the terminal lacks FDA (F3).
- **"Trash not in the built-in whitelist".** Still true: not in `DEFAULT_WHITELIST_PATTERNS` or `SAFETY_WHITELIST_PATTERNS` (`base.sh`).
- **"Exempt it by adding ~/.Trash via mole clean --whitelist".** Works. "Tick the Trash row" is more precise; do not hand-create the file (F2).
- **"MOLE_SKIP_TRASH_CLEANUP=1 also works".** **False from V1.61.0** (F1).
- **"mole's safe deletes move to the Trash".** Still true for analyze, uninstall (unless `--permanent`) and slim. `mole clean` removes directly.
- **Spec: no chezmoi-managed mole config.** Still true. Mole writes these itself; the set is unchanged from V1.53.0, plus `install_channel` for script installs only:
    - `~/.config/mole/`: `whitelist`, `whitelist_optimize`, `purge_paths`, `status_prefs`, and `clean-list.txt` (dry-run output, `bin/clean.sh:49`);
    - `~/.cache/mole/*`;
    - `~/Library/Logs/mole/*`.

    `~/.config/mole` is absent on Intel.

- **Spec: mole is never invoked automatically.** Unchanged in dotfiles. The upstream skill or plugin (F18) would break this if adopted.
- **Spec: "mole does not empty the Trash" requirement.** Still valid. The text needs F1, and optionally F2.
- **Earlier finding: `~/.claude` as uninstall leftovers.** No regression (F9).

Never-touch list, for the targets new or changed in V1.54.0–V1.64.0:

| Path                                                  | Touched in range?                                                                                                                                                           |
| ----------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `~/.config/chezmoi/key.txt`, `~/.local/share/chezmoi` | No. No reference anywhere in `lib`@V1.64.0 (grep: `chezmoi`, `key.txt`).                                                                                                    |
| `~/.claude`                                           | Read only: the F10 configuration scan of `settings.json`. Purge of `~/.claude/worktrees` artifacts predates the range. No new delete target.                                |
| `~/.config/*`                                         | Uninstall name-derived candidates predate the range; since V1.60.0 they are unselected by default, and `--with-data` selects them (F9). The fish config is only read (F10). |
| `~/.local/bin`                                        | No new target. It is only used as the "current version" reference for the pre-existing `~/.local/share/claude/versions` pruning (`dev.sh:4040-4047`).                       |
| `~/.local/share/mise`                                 | Size only (F13).                                                                                                                                                            |
| `~/.cache/uv`                                         | `uv cache prune` predates the range and is unchanged (`dev.sh:71-80@V1.53.0`, `:99-110@V1.64.0`).                                                                           |
| `~/WebstormProjects`                                  | Yes, but more guarded: clean's project caches (F7) and purge's `node_modules` (F8).                                                                                         |
| Homebrew caches                                       | Yes: `brew cleanup --prune=30` without the size gate (F5) and `var/log` (F6). Pinned kegs are safe.                                                                         |
| Docker/OrbStack                                       | Report only (F13).                                                                                                                                                          |
| Xcode/simulator                                       | Yes: old DeviceSupport, XCTestDevices clones, cached IPSW (F15).                                                                                                            |
| Browser data                                          | Caches, signing clones and leaked automation profiles only (F14, F16). Profiles are untouched. Uninstall removes only native-host manifests it owns (F9).                   |

Handoff to slice B: the real candidate is 1.76.0, so recheck at that tag:

- the lock/record pair list (F8, bun);
- that `MOLE_SKIP_TRASH_CLEANUP` is still gone (F1);
- the `run_mole_command` update gating (F4);
- the whitelist-replaces-defaults semantics (F2).

## 4. Formula

Covered in `mole-1.65.0-1.76.0.md`.

## 5. Open questions for the owner

1. **F1.** When the upgrade lands, drop the `MOLE_SKIP_TRASH_CLEANUP` sentence from the manual and reword the spec scenario to "the whitelist Trash row is the only opt-out". Recommended: yes, in the same change as the upgrade.
2. **F2.** Reword the manual to "tick the Trash row in `mole clean --whitelist`; never hand-create `~/.config/mole/whitelist`". A hand-made file drops the JetBrains and Playwright cache defaults. Recommended: yes.
3. **F4.** Add one manual line saying the in-app update notice is ignored because mole follows the brew freeze? There is no way to turn it off. Recommended: yes, one line.
4. **F5.** On the Intel host, tick "Homebrew downloaded packages" so that `mole clean` keeps source tarballs and skips `brew cleanup`? Recommended: no; the freeze is safe either way.
5. **F18.** Install the upstream Mole skill or plugin for Claude Code/Codex? Recommended: no; it conflicts with "invoked only on demand".
6. **F17.** Mention `mole slim` (work Mac only) in the manual, with its Trash interaction? Recommended: no, unless the work Mac needs the space.
7. **F24.** Add a `mole history` row to the manual table? Recommended: optional.
8. **Out of range, unchanged.** `mole completion` appends a line to `~/.zshrc`, which chezmoi manages (`bin/completion.sh:210,262-265,324-326@V1.64.0`). Should the manual warn against running it? Slice B and the formula review settle whether completions already ship with the formula.
