# starship 1.26.0 → 1.28.0 (Homebrew upgrade dossier)

Range extended by the coordinator from 1.27.0 to **1.28.0**, which homebrew-core already ships. Both hosts run 1.26.0. This host is x86_64 on macOS 15.8.3, with starship **pinned** and poured from the `sonoma` bottle.

## Range read

| Release | Date | Source |
|---|---|---|
| v1.27.0 | 2026-10-17 | https://github.com/starship/starship/releases/tag/v1.27.0 · compare https://github.com/starship/starship/compare/v1.26.0...v1.27.0 (144 commits) |
| v1.28.0 | 2026-12-06 | https://github.com/starship/starship/releases/tag/v1.28.0 · compare https://github.com/starship/starship/compare/v1.27.0...v1.28.0 |

- There are no patch releases in the range, and nothing upstream is newer than 1.28.0 (`gh release list`, 2026-12-07).
- Advisories read in full through `gh api repos/starship/starship/security-advisories/<id>`:
  - GHSA-x486-6jjc-phfp, medium, fixed in 1.27.0
  - GHSA-679r-jwc5-r5m3, medium, fixed in 1.27.0
  - GHSA-pm3v-fg6w-qmc6, medium, fixed in 1.28.0
  - GHSA-r2hw-7cvg-2mf3, **high**, fixed in 1.28.0
  - GHSA-xx2g-fvcw-25r5, low, fixed in 1.28.0
- Source was read from a blobless clone at the tags: `git diff v1.26.0 v1.28.0 -- src .github/config-schema.json docs/public/presets/toml/nerd-font-symbols.toml` (101 files).

## Findings

| # | Finding | Class | Lands in | Evidence |
|---|---|---|---|---|
| 1 | **Skip 1.27.0 and go to 1.28.0.** GHSA-r2hw-7cvg-2mf3 (high): the `rust` module runs `<rustup_home>/toolchains/<channel>/bin/rustc`, and `<channel>` comes unvalidated from `rust-toolchain[.toml]`. A cloned repo can therefore run code when you `cd` into it, with the default config. Affects ≥1.10.0 ≤1.27.0. Our `rust` module is on: the toml sets `[rust]`, and the spec scenario "Entering a Rust project" requires auto-detect. **We are exposed on 1.26.0 today.** GHSA-pm3v (1.23–1.27) and GHSA-xx2g (≤1.27) are also fixed only in 1.28.0. | nothing-to-do (security; sets the target version) | tool; dotfiles `.chezmoitemplates/brew-versions:47` | Advisory `vuln` ranges. Fix verified in source: `src/modules/rust.rs@v1.28.0`. `is_valid_toolchain_name` (:568-575) accepts only a single `Component::Normal`; `read_channel` (:291, :310) ignores "invalid or path-based toolchain names"; the lookup (:596) skips anything that isn't a plain name. Regression tests are at :2086. |
| 2 | 1.27.0 fixes GHSA-x486 (a `package.json` symlink to `/dev/zero` causes an unbounded read, `package` module, default on) and GHSA-679r (`exec_git` passed `--git-dir`, which skips git's ownership check). In 1.28.0, every git command starship runs sets `GIT_NO_LAZY_FETCH=1` and `GIT_ALLOW_PROTOCOL=` (empty). Repos whose `.git` belongs to another uid get reduced trust: `use_git_executable` returns `Some(false)`, so status uses the in-process gitoxide path. Only reftable repos drop to `rev-list` ahead/behind counts. We set none of fsmonitor, reftable, sparse index or partialClone (`rg` empty), and our repos are our own uid. | nothing-to-do | tool | `src/context/git_repo.rs@v1.28.0` (`use_git_executable`, `exec_git_with_required_trust`) |
| 3 | **No x86_64 macOS bottle since 1.27.0.** The 1.26.0 bottle block had `sonoma` (Intel) and `arm64_sonoma`. The 1.27.0 and 1.28.0 blocks have only `arm64_golden_gate`, `arm64_tahoe`, `arm64_sequoia`, `arm64_linux` and `x86_64_linux`. **This Intel host will build from source.** | breaking (install path) | tool/host (no dotfiles change needed for brew to build) | homebrew-core `Formula/s/starship.rb` at 157747cdc (1.26.0 bottle), 203cac665 (1.27.0 bottle) and HEAD bbc229b34 (1.28.0 bottle) |
| 4 | Version pin: `.chezmoitemplates/brew-versions:47` changes from `starship\|1.26.0` to `1.28.0`. `brew list --pinned` includes starship. `tests/install-script.test.ts:200` lists the package name only, with no version. | nothing-to-do (routine bump) | dotfiles | files read |
| 5 | Config compatibility: every key in `dot_config/starship.toml` exists in the v1.28.0 schema, which sets `additionalProperties:false` and `deny_unknown_fields`. **No default changed between 1.26.0 and 1.28.0 for any key we set.** The only default changes in modules we configure are `git_branch.ignore_remotes` (new, `[]`) and `os.symbols` (gains Bazzite, Hurd, KDENeon). | nothing-to-do | dotfiles | Programmatic check of our toml (via `tomllib`) against `.github/config-schema.json` at both tags |
| 6 | `git_status` ahead/behind is rewritten in-process: gix `fn ahead_behind` replaces `git for-each-ref %(upstream:track)` (b9432ccb, "update gix to 0.91.0", in 1.28.0). It resolves `branch.<n>.remote`/`merge` plus the remote fetch refspec, locally only, and returns None for a detached or unborn HEAD or a gone upstream (the old code also gave None on `[gone]`). Reftable repos instead use `git rev-list --left-right --count HEAD...@{upstream}`. Our ahead/behind/diverged strings and the three spec scenarios ("Ahead/Behind/Diverged") depend on it. | nothing-to-do; check after upgrade | dotfiles (spec scenarios) | `git diff v1.26.0 v1.28.0 -- src/modules/git_status.rs`. **Source-read only**: the empirical check with the 1.28.0 release binary was denied by the permission classifier. |
| 7 | macOS `git_status` worktree scan: the thread cap was 3 when `STARSHIP_NUM_THREADS` was unset. It is now gix's default (`num_configured_starship_threads()` → None), from b9432ccb. We do not set `STARSHIP_NUM_THREADS` (`rg STARSHIP_` empty). | nothing-to-do (candidate D) | live host env if ever needed | `src/modules/git_status.rs` diff; `src/lib.rs:30@v1.28.0` |
| 8 | Painting and escaping refactor: #7773 (`src/painted.rs`) and 34258e4 (control characters from untrusted text show as `^[`, GHSA-xx2g). zsh `%`→`%%` escaping moved from the formatter to `Painted::escaped_for`. Our format strings contain no `%`. | nothing-to-do | — | `src/formatter/string_formatter.rs` diff |
| 9 | zsh init glob fix: `[[ $ZSH_VERSION == ([1-4]*) ]]` becomes `[1-4]*` (8cc4307). The `eval "$(starship init zsh)"` line at `dot_zshrc.tmpl:127` is unchanged. | nothing-to-do | — | `src/init/starship.zsh` diff |
| 10 | hostname: SSH is now also detected through `SSH_CLIENT` and `SSH_TTY` (d1f5271). We set `hostname.ssh_symbol`, and `ssh_only` defaults to true. The host name and our ssh_symbol now show in SSH sessions that lack `SSH_CONNECTION`. | nothing-to-do | — | `src/modules/hostname.rs` diff |
| 11 | directory: a symlink into a repo subdirectory now renders (2bc6acf), and `before_repo_root_style` applies without `repo_root_style` (7a6426e, not used). We use `truncate_to_repo`. | nothing-to-do | — | `src/modules/directory.rs` diff |
| 12 | git_commit returns None on an unborn HEAD (a94a596). We set only `tag_symbol`. | nothing-to-do | — | release notes |
| 13 | New `jj_bookmark`, `jj_change`, `jj_metrics` and `jj_status` modules, and jj support in `vcs`. They are not in `PROMPT_ORDER` (`src/configs/starship_root.rs@v1.28.0`), so they show only through `$vcs` or an explicit format. We don't use jj. | nothing-to-do | — | schema diff; `git grep jj starship_root.rs` |
| 14 | `claude_model` gains an `effort` variable (ea4098c, 1.27.0) for `starship statusline` (since 1.25.0). claude-hud owns the Claude Code statusline (`dot_claude/modify_settings.json.tmpl:361`), and the archived `2026-05-02-bump-brew-deps` proposal ruled `starship statusline` out of scope. | nothing-to-do | — | `src/utils/statusline.rs@v1.28.0` |
| 15 | Other module changes we don't use or that only affect detection: `git_branch.ignore_remotes` (0f9da35); a new `scaleway` module; aws shows with a credential server; battery `paused_symbol`, whose default is already a Nerd glyph; `sudo.use_legacy_check` (sudo is off by default); Zig `build.zig.zon`, Gradle `.kts`, Terraform `.tofu` and Maven `.mvn` detection; rust, java and go version fixes; swift perf; `character` conditional-format fix (we use the default format). | nothing-to-do | — | release notes; `src/configs/*` diff |
| 16 | Docs: `docs/manual.html` has 0 starship hits, and README mentions starship only generically. There is no version or option text to update. | nothing-to-do | — | `rg` |

Live host config: `~/.config/starship.toml` is byte-identical to `dot_config/starship.toml` (`diff` empty).

## Config values equal to defaults (v1.28.0 source)

**No spec requirement. Remove under the owner rule:**

| Key | Ours | Default |
|---|---|---|
| `directory.home_symbol` | `"~"` | `src/configs/directory.rs:70` `"~"` |
| `git_status.untracked` | `"?"` | `src/configs/git_status.rs:55` `"?"` |
| `git_status.conflicted` | `"="` | `src/configs/git_status.rs:50` `"="` |

**Bound by a spec requirement.** Removing any of these needs a spec delta in a new openspec change, because the archive is frozen.

| Key | Default | Requirement in `openspec/specs/starship-config/spec.md` |
|---|---|---|
| `character.success_symbol` / `error_symbol` / `vimcmd_symbol` | `src/configs/character.rs:26-28` (identical) | "Explicit character module" |
| `cmd_duration.min_time = 2_000`, `show_milliseconds = false` | `src/configs/cmd_duration.rs:26,28` | "Explicit command duration config" |
| `directory.truncate_to_repo = true`, `truncation_length = 3` | `src/configs/directory.rs:57,56` | "Directory truncation with repo awareness" ("explicitly") |
| `hg_branch`, `fossil_branch`, `pijul_channel` `disabled = true` | `src/configs/{hg_branch,fossil_branch,pijul_channel}.rs:27` | "Disable unused modules" |
| `nodejs.symbol = " "` | `src/configs/nodejs.rs:27` (identical glyph) | "Preserve Nerd Font Symbols preset" |

These values were made explicit on purpose: `openspec/explorations/starship-enhancement.md:98` says "making it explicit prevents surprises if Starship changes defaults" (archived change `2026-03-06-starship-enhancement`). That rationale predates the owner rule.

None of these defaults changed in 1.26.0 → 1.28.0, so this is pre-existing debt, not something the upgrade causes.

## Candidates worth a decision

- **A. Default-equal values.**
  - Drop the 3 values that no spec requires.
  - For the spec-bound ones, either (a) drop them and amend the spec, which removes 11 toml lines and 4 requirements' "explicit" wording, or (b) keep them and record an exception to the owner rule.
- **B. Inert config: these symbols never render.**
  - `[os.symbols]`, 45 entries: `os` defaults to `disabled = true` (`src/configs/os.rs:101`), and we never enable it. The block already lacks 16 of the default's OS keys.
  - `[memory_usage].symbol`: the module is off by default (`src/configs/memory_usage.rs:25`).
  - The symbols on modules we disable ourselves: `conda`, `guix_shell`, `nix_shell`, `hg_branch`, `fossil_branch`, `pijul_channel`.
  - Options: drop everything that never renders and amend "Preserve Nerd Font Symbols preset", or keep it all for preset fidelity. Enabling `[os]` instead would add the macOS glyph to every prompt.
- **C. Preset drift.**
  - Our toml is an older snapshot of `nerd-font-symbols`. Compared with the 1.26.0 preset, it lacks 49 keys and has 15 different glyphs: aws, conda, dart, gcloud, java, nim, and 9 os.
  - 1.28.0 adds `scaleway.symbol`, `battery.paused_symbol`, `jj_bookmark.symbol` and os Bazzite/Hurd/KDENeon.
  - Options: resync from `starship preset nerd-font-symbols`, or keep the snapshot frozen. The spec only requires that existing overrides are kept.
  - Resyncing changes the glyphs shown for aws, gcloud, java, dart, nim and conda.
- **D. `STARSHIP_NUM_THREADS`.** Set it only if `git_status` latency or CPU gets worse in large repos after the gix 0.91 thread-cap removal. It would land in the live host env or `dot_zshrc.tmpl`.
- **E. `git_branch.ignore_remotes`.** No use today, because `always_show_remote` is off.

## Formula / build facts (homebrew-core HEAD, 1.28.0)

- `url`: `archive/refs/tags/v1.28.0.tar.gz`. There is no `revision` line (`brew info`: revision 0). License ISC.
- Build deps: `rust`, `cmake` and `pkgconf`.
  - The crate requires `rust-version = "1.95"` (`Cargo.toml@v1.28.0`).
  - This host has rust 1.99.1, cmake 4.4.4 and pkgconf 3.0.11.
  - `brew outdated` lists rust 1.100.1 and cmake 4.5.1, so the source build may upgrade them first (not verified).
  - None of the three is pinned or in BREW_VERSIONS.
- Runtime deps: none on macOS. `on_linux`: `dbus`, `zlib-ng-compat`.
- Bottles:
  - Current block: `arm64_golden_gate`, `arm64_tahoe`, `arm64_sequoia`, `arm64_linux`, `x86_64_linux`, plus `manifest_sha256`.
  - **There is no Intel macOS bottle (no `sequoia` or `sonoma` key)**, so the macOS 15 Intel host builds from source.
  - `arm64_sonoma` was dropped too.
- The formula has `deny_network_access!`, with a `fetch` step (`cargo fetch` with `std_cargo_fetch_args`), added 2026-09-15/21.
- Install is `cargo install *std_cargo_args`, plus `generate_completions_from_executable(bin/"starship", "completions")`, which installs bash, zsh and fish completions.
- No shell init files or caveats.
- Test: `starship module character`, run with an empty `STARSHIP_CONFIG`.

## Open questions for the owner

1. Which macOS version and arch is the other host on? It gets a bottle only on arm64 Sequoia, Tahoe or Golden Gate. arm64 Sonoma and every Intel Mac build from source since 1.27.0.
2. Do you accept a source build on this Intel host? It may pull rust 1.100.1 and cmake 4.5.1 first.
3. A: what to do with the spec-bound default-equal values: drop them and amend the spec, or keep them as an exception.
4. B: drop the inert symbols (os, memory_usage, and our own disabled modules), or keep them for preset fidelity.
5. C: resync the Nerd Font preset, or freeze the snapshot.

## Notes on this research

- `brew outdated` triggered Homebrew's auto-update: homebrew-core moved from cc1f76f2de to 80d61bb6f2. Nothing was installed, upgraded, pinned or unpinned.
- The empirical 1.28.0-vs-1.26.0 render check (downloading the release binary) was denied by the permission classifier, so finding 6 rests on source reading only.
