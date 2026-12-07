# zoxide 0.10.0 → 0.11.0 (dossier, 2026-12-07)

Read-only research. Intel host checked live: x86_64, macOS 15.8.3, zoxide 0.10.0 (pinned, poured from bottle), fzf 0.74.4, rust 1.99.1.

## Range read

| Release | Date | Sources read |
|---|---|---|
| [0.11.0](https://github.com/ajeetdsouza/zoxide/releases/tag/v0.11.0) | 2026-12-03 | release notes; [CHANGELOG.md@v0.11.0](https://github.com/ajeetdsouza/zoxide/blob/v0.11.0/CHANGELOG.md); [compare v0.10.0...v0.11.0](https://github.com/ajeetdsouza/zoxide/compare/v0.10.0...v0.11.0) (60 commits, every file patch listed); full source at the tag: `templates/zsh.txt`, `src/config.rs`, `src/db/mod.rs`, `src/db/stream.rs`, `src/cmd/{cmd,add,query}.rs`, `src/util.rs`, `Cargo.toml`, `Cargo.lock`, `README.md`, `man/man1/*.1` |

0.11.0 is the only release after 0.10.0. **No newer release upstream** (`gh release list`: 0.11.0 is Latest).

Extra source read for verification: the `dirs` crate 6.0.0 (v0.10.0 lock) and 7.0.0 (v0.11.0 lock) from static.crates.io. sha256 `8d57d423…cd8f` matches the v0.11.0 `Cargo.lock` checksum.

## Findings

| # | Finding | Class | Lands in | Evidence |
|---|---|---|---|---|
| 1 | **macOS DB moves and changes format.** Default data dir: `$XDG_DATA_HOME/zoxide` if absolute, else `~/.local/share/zoxide` (was `~/Library/Application Support/zoxide`). File: `db.txt` (plaintext) replaces `db.zo` (bincode). The first zoxide call migrates the DB and **deletes `db.zo`**. The empty legacy dir stays behind. | breaking (one-way live-state migration; no repo file changes) | live host state, both hosts; apply tasks of the dotfiles change | `src/config.rs:33-40` (macOS `data_local_dir`), `:15` `data_dir_legacy` → `dirs::data_local_dir`; `src/db/mod.rs:45-95` (`with_config`: read `db.txt`; if absent, read legacy `db.zo`, print, save, `remove_file`). ajeetdsouza/zoxide#1288, #1387, #1389. **Verified:** `dirs` 7.0.0 `src/mac.rs` is byte-identical to 6.0.0 (`data_local_dir` = `$HOME/Library/Application Support`), and `dirs-sys` is 0.5.0 in both locks. So the legacy lookup hits the live file. Live: `~/Library/Application Support/zoxide/db.zo` (20 KB, 197 entries); `~/.local/share/zoxide` absent; `XDG_DATA_HOME` and every `_ZO_*` unset (only `XDG_CONFIG_HOME` is exported, `dot_zshrc.tmpl:8`). |
| 1a | One-time stderr line `zoxide: migrating database to the new format` (from/to) on the first call in any context: interactive `cd` hook, a Claude Code Bash `cd <keyword>`, or tv's `zoxide query -l`. | breaking (cosmetic, once) | apply tasks | `src/db/mod.rs:71` |
| 1b | **No lock.** Source-derived race, not observed. Process B reads "no db.txt" before A renames its new db.txt into place. A then deletes db.zo before B reads it. B builds an empty DB, `add` makes it dirty, and B's save **overwrites the migrated db.txt** (whole frecency history lost). The window is microseconds, but there are many concurrent shells (AoE panes, agents). | breaking (mitigable) | apply tasks | `src/db/mod.rs:45-95`: read → migrate → `util::write` (tmp+rename) → `remove_file`; `None => Database { … Vec::new() }` at `:93`; no locking anywhere in `db/` or `util::write` |
| 1c | **Rollback is lossy.** 0.10.0 never reads db.txt. After migration it finds no db.zo and starts empty. | breaking | apply tasks (backup) | same `with_config`; 0.10.0 opened `db.zo` only |
| 2 | Zsh `__zoxide_doctor` **unchanged**. The guard is still `_ZO_DOCTOR`, then `[[ $- == *i* ]] || return 0`, then the `chpwd_functions` check for the pwd hook. The 0.11.0 doctor fixes are POSIX (`--hook none/pwd`, ajeetdsouza/zoxide#1317) and Bash (wrapped `PROMPT_COMMAND`, ajeetdsouza/zoxide#1360). The deleted override must stay deleted; memory note `feedback_zoxide_cmd_cd.md` stays valid. | nothing-to-do | — | the zsh.txt diff has 2 hunks, neither in the doctor; the whole `__zoxide_doctor` function (template source, through its closing brace) is byte-identical v0.10.0↔v0.11.0; `templates/zsh.txt@v0.11.0:56-80`, guard `:62` |
| 3 | `compdef` call wrapped in `if … fi`: init no longer leaves exit status 1 when `compinit` hasn't run (ajeetdsouza/zoxide#1362). | nothing-to-do | — | `zsh.txt:179`. Interactive shells already have `compdef` (OMZ). Non-interactive shells skip the whole `[[ -o zle ]]` block. The agent-shell block follows the eval anyway (`dot_zshrc.tmpl:451-460`). |
| 4 | `cygpath` fix in `__zoxide_pwd` | nothing-to-do | — | inside `{%- if cfg!(windows) %}`; not compiled on macOS |
| 5 | `--cmd cd`, hook (`pwd` → `chpwd_functions`), Space-Tab completion and `cd`/`cdi` bodies unchanged. `contrib/completions/_zoxide` is **not** in the compare file list, so the stale-compinit-dump concern from `openspec/explorations/brew-update-2026-08-sweep.md:61` does not apply this time. | nothing-to-do | — | compare file list; `zsh.txt:52, 95-140` |
| 6 | fzf: arguments and the `_ZO_FZF_OPTS` logic are unchanged; minimum fzf is still v0.51.0 (host 0.74.4). Our `FZF_DEFAULT_OPTS` (`dot_zshrc.tmpl:161-172`) is inherited by zoxide's fzf. zoxide's CLI args override `--height` (45%), `--border=sharp`, `--preview` (ls) and `--preview-window` (down,30%). Our Catppuccin `--color`s and `ctrl-/:toggle-preview` carry through to `cdi` and Space-Tab. | nothing-to-do | — | `src/cmd/query.rs:88-110` (no changed lines touch the args), `src/util.rs` `Fzf::new`/`enable_preview`; README@v0.11.0 "minimum supported fzf version is v0.51.0" |
| 7 | `zi`/`cdi` exits cleanly instead of panicking when stdout closes early (ajeetdsouza/zoxide#1314). | nothing-to-do (free fix) | — | `query.rs` `pipe_exit`; `util.rs` `FzfChild::write` BrokenPipe |
| 8 | `zoxide add` of an excluded path now **removes** an existing entry instead of skipping it. Our only exclude is the default `$HOME`. | nothing-to-do | — | `src/cmd/add.rs` patch; `db/mod.rs:167` `add_update` → `remove` |
| 9 | DB hygiene: paths with newlines are skipped, a UTF-8 BOM is accepted, file permissions are preserved on save. | nothing-to-do | — | `db/mod.rs` `is_excluded`/`deserialize`; `util.rs` `write` (ajeetdsouza/zoxide#1321, #1357, #1359) |
| 10 | Import fixes (atuin in UTC, non-absolute entries skipped, empty env vars treated as unset). | nothing-to-do (we don't import) | — | CHANGELOG |
| 11 | Bash/POSIX/Fish/Nushell/PowerShell/Tcsh fixes, including POSIX `z -- dir` and dash-prefixed dirs. | nothing-to-do (zsh only; zsh already had both) | — | CHANGELOG; zsh.txt `__zoxide_z` |
| 12 | Release binaries get GitHub artifact attestations. | nothing-to-do | — | brew builds from the source tarball (sha256 in the formula) |
| 13 | **No x86_64 macOS bottle** for 0.11.0; the 0.10.0 bottle had `sonoma`, which this host poured. Intel = source build. | apply constraint | tool (Intel host) | see Formula facts |

Other repo surfaces checked and unaffected: tv cable `~/.config/television/cable/zoxide.toml` (live, not in the repo) only runs `zoxide query -l` and `zoxide remove`. `tests/agent-shell.test.ts:44-49` only checks ordering. `tests/install-script.test.ts:203` and `.chezmoitemplates/brew-versions:59` list the package. `docs/manual.html:670` and `README.md:39` don't mention the DB path. No `exact_` chezmoi dirs exist, nothing manages `~/.local/share` besides the chezmoi source, and no `_ZO_*` or `Application Support/zoxide` reference exists anywhere. DATF, monolab and knowledge: no zoxide use. agentic-task: only agentic-task-qt8 (tmux sessionx, open), which would use `zoxide query` and is unaffected.

## Config values equal to defaults

None. From `src/cmd/cmd.rs@v0.11.0`: `--cmd` defaults to `"z"` and we pass `cd`; `--hook` defaults to `"pwd"` and we don't pass it. No `_ZO_*` vars are set in the repo or the live env. `--cmd cd` is the only flag.

## Candidates worth a decision

1. **Accept the new DB location (default) vs pin the old one.** Accept: zero config, and `~/.local/share/zoxide/db.txt` matches our XDG convention. Pinning `_ZO_DATA_DIR="$HOME/Library/Application Support/zoxide"` in `dot_zshrc.tmpl` still converts db.zo→db.txt there, so it only keeps the folder. Note: if `XDG_DATA_HOME` is ever exported, zoxide follows it; contexts with different values would split the DB.
2. **Migration procedure (apply tasks, both hosts).**
   (a) Before `brew upgrade`: `cp` db.zo to a durable path, e.g. `~/.local/state/dotfiles/zoxide-db.zo.0.10.0`, and record `zoxide query -l --all | wc -l` (197 on Intel today).
   (b) In the upgrade window (AoE closed, as in the agent-sessions change), right after the upgrade, run one `zoxide query -l --all >/dev/null` before any other shell does a `cd`. Use `--all`: without it the stream drops missing dirs older than 3 months (`src/db/stream.rs` ttl) and the count no longer matches.
   (c) Verify: `wc -l < ~/.local/share/zoxide/db.txt` equals the pre-count (only excluded paths could drop, and `$HOME` is never stored), `db.zo` is gone, `rmdir "$HOME/Library/Application Support/zoxide"`.
   (d) Run the memory note's check, `zoxide init zsh --cmd cd | grep -A3 __zoxide_doctor`, which shows the `$- == *i*` guard.
   (e) Only then run the "clean stderr on cd in Claude Code Bash" check (archived 2026-08-20 task 7.4); otherwise it sees the one-time migration line.
3. **Dead tv trigger (outside this range).** `dot_config/television/config.toml:38` `"zoxide" = ["z"]` and `openspec/specs/television-config/spec.md:68` map `z`, but `--cmd cd` defines no `z` (`whence -w z` → none). `cd` already belongs to the `dirs` channel. Options: drop the row (config + spec delta), or keep it as harmless.
4. **`_ZO_EXCLUDE_DIRS` for agent scratch dirs.** 7/197 entries are `/private/tmp/claude-501/…` and `/var/folders/…`; 102 are worktrees (legitimate). Setting the var **replaces** the `$HOME` default (README/man clarified in 0.11.0, ajeetdsouza/zoxide#1386), so the value must include `$HOME`. Missing dirs are pruned after 3 months anyway (`src/db/stream.rs` ttl). Low value.
5. **Hand-editable `db.txt`** (`<epoch>\t<rank>\t<path>`). Allows a one-time prune with an editor or grep; `zoxide edit` already existed. No setup change.
6. **`_ZO_FZF_OPTS`**: not worth it. Setting it replaces `FZF_DEFAULT_OPTS` for zoxide's fzf entirely (`query.rs:90-91`), so `cdi` would lose the Catppuccin colors unless they are duplicated.
7. **`zoxide import atuin`** (0.10.0 feature, UTC fix in 0.11.0): could seed a DB on a fresh host. Both hosts already have DBs, so it only matters for a new machine.

## Formula / build facts (homebrew-core `Formula/z/zoxide.rb`, commit 481a101d)

- 0.11.0, revision 0 (none); source tarball `v0.11.0.tar.gz`, sha256 `86f29b85…6508`; MIT.
- Bottles: `arm64_golden_gate`, `arm64_tahoe`, `arm64_sequoia`, `arm64_linux`, `x86_64_linux`. **No x86_64 macOS key** (0.10.0 at dd0221be had `sonoma`). `brew info` on the Intel host: `bottle: false`.
- Build dep `rust` only; **no runtime deps**. MSRV `rust-version = "1.95.0"` (Cargo.toml@v0.11.0); installed rust 1.99.1 is a leaf, installed as a dependency, and is enough. brew offers rust 1.100.1, also with no Intel bottle (only `arm64_*` keys). Reuse rule R1 from the github-worktrees change: rust stays, and the apply stops if brew plans to upgrade or build rust. Check `brew upgrade --dry-run` / the install plan at apply time; not run here.
- `deny_network_access!` plus a `def fetch` that runs `cargo fetch` (std_cargo_fetch_args) before an offline `cargo install`. 0.11.0 also fixes builds from a read-only source dir (`build.rs`).
- Installs bash/zsh/fish completions (`contrib/completions`, unchanged in range) and `share/man`. No shell init files and no caveats; test runs `zoxide add /` then `query`.
- zoxide is **pinned** (`brew list --pinned`); BREW_VERSIONS row `.chezmoitemplates/brew-versions:59` `zoxide|0.10.0` → `0.11.0`. Upgrade through `brew-upgrade-pinned`/`brew-sync-frozen`; the amd64 13 GiB free-disk floor applies (exit 3).
- Cargo deps changed: `dirs` 6→7 (macOS paths identical), `ouroboros` removed.

## Open questions for the owner

1. DB location: accept `~/.local/share/zoxide` (recommended) or pin `_ZO_DATA_DIR` to the old folder?
2. Fold the migration steps (durable backup, one deliberate `zoxide query -l --all` migrating call in the window, count check against `db.txt`, `rmdir` of the legacy dir) into the change's tasks for both hosts? Recommended: yes.
3. Where should the durable `db.zo` backup live, and for how long?
4. tv `"zoxide" = ["z"]` trigger: drop it (config + spec) or leave it?
5. `_ZO_EXCLUDE_DIRS` for agent temp dirs: recommended no.
6. Not checked: the work Mac's `XDG_DATA_HOME`/`_ZO_DATA_DIR` and its DB location (no access from here). Check before its upgrade.
