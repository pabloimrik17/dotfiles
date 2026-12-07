# direnv 2.37.1 → 2.38.2 (+ bash 5.3.15 → 5.3.20) — changelog dossier

Host checked: Intel x86_64, macOS 15.8.3. direnv 2.37.1 (pinned, poured from the `sonoma` bottle), bash 5.3.15 (dep, unpinned, poured from bottle), go 1.27.4, CLT 26.3 at /Library/Developer/CommandLineTools.

## Range read

**direnv** (215 commits, https://github.com/direnv/direnv/compare/v2.37.1...v2.38.2)
- v2.38.0: tagged but never published, because its binaries failed to upload (stated in the 2.38.1 notes, direnv/direnv#1630).
- v2.38.1 (2026-10-06): https://github.com/direnv/direnv/releases/tag/v2.38.1
- v2.38.2 (2026-10-10): https://github.com/direnv/direnv/releases/tag/v2.38.2
- CHANGELOG at the tag: https://github.com/direnv/direnv/blob/v2.38.2/CHANGELOG.md
- Source read at both tags: `internal/cmd/shell_zsh.go` (also at v2.38.1), `config.go`, `cmd_hook.go`, `main.go`, `GNUmakefile`, `stdlib.sh` (full diff), `rc.go`, `cmd_export.go`, `env.go`, `log.go`.
- Newer than the target: no release. v2.38.2 is the latest. master is 2 commits ahead; one is direnv/direnv#1638, which scopes `vars` with `local` in the zsh hook.
- Open upstream issues filed after the release: direnv/direnv#1653 (Ctrl-C during a load restarts it; reported for bash), direnv/direnv#1639 (fish only), direnv/direnv#1688/#1689/#1690 (fetchurl, `whitelist.prefix`; not used here).

**bash** (patches from https://ftp.gnu.org/gnu/bash/bash-5.3-patches/)
- bash53-016 … bash53-020 were downloaded. Their sha256 sums match the `patch_checksum_pairs` in homebrew-core.
- Bug reports read: bug-bash 2026-06/msg00126 (016) and 2026-08/msg00010 (019).
- homebrew-core `Formula/b/bash.rb` in range:
  - e4762dd42f (2026-09-15) bash 5.3.20, adds 016–020
  - e02ec95ad0 bottle; drops the Intel `sonoma` bottle
  - 9d390e8ea5 `deny_network_access!`
  - 23ed790540 `manifest_sha256`
- Newer than the target: none. bash53-021 returns 404, and there is no bash-5.4 tarball on ftp.gnu.org.

| Patch | One line | Affects us? |
|---|---|---|
| 016 | Here-docs and here-strings of 512 B to 64 KiB could hang on macOS once system-wide pipe memory reaches 16 MiB, because XNU shrinks pipes to 512 B. Fix: non-blocking write, falling back to a temp file. The patch also edits the generated `configure` (`-DPIPESIZE_DYNAMIC` for darwin), so Homebrew's plain `./configure` picks it up. | Benefit. direnv's stdlib `PATH_add`/`path_add` run `read -ra … <<<"${!1}"` on PATH (over 512 B) under brew bash. |
| 017 | Bundled readline: redisplay with a multibyte prompt when the cursor is not at column 0 | No. Brew bash links `/usr/local/opt/readline` (otool), so bundled readline patches never reach the binary. |
| 018 | Bundled readline: crash when the prompt wraps more than 256 lines; redraw of escape sequences | No (same reason) |
| 019 | macOS `isalpha()` is true for bytes 128–255, so `$VAR` directly followed by a UTF-8 character swallowed a byte (`set -u` abort, or an empty expansion) | No. A repo-wide `rg -P '\$[A-Za-z_]\w*[^\x00-\x7F]'` (excluding only openspec, md, html and ts) found nothing, `modify_` toml and json included. Fixed only in brew bash; /bin/bash 3.2 keeps the bug. |
| 020 | Bundled readline: recompute prompt wrap columns on every SIGWINCH | No (same reason) |

## Findings

| # | Finding | Class | Lands in | Evidence |
|---|---|---|---|---|
| 1 | 2.38.1 zsh hook added a `ZSH_EVAL_CONTEXT` guard. It skipped chpwd whenever the `cd` ran outside a `toplevel` context; direnv/direnv#1633 names Ghostty's new-tab `cd` and a picker that runs `cd` inside a widget function. 2.38.2 removes the guard. **Land exactly 2.38.2, never 2.38.1.** The repo sets Ghostty `shell-integration = detect` (`dot_config/ghostty/config:53`). fzf ALT-C was not affected: it writes `builtin cd` into `BUFFER` and calls `accept-line`, so the cd runs at toplevel (traced in `fzf --zsh`). tv widget cds were not traced. | breaking (2.38.1 only) | dotfiles `.chezmoitemplates/brew-versions:23` → `"direnv\|2.38.2"` | `shell_zsh.go` at v2.38.1 vs v2.38.2; direnv/direnv#1633, direnv/direnv#1634. **Verified** in the source at both tags. The formula only offers 2.38.2. |
| 2 | zsh hook returns early when the shell is `! -o interactive` or `ZSH_SUBSHELL != 0` (direnv/direnv#1583, kept in 2.38.2). `(cd p && cmd)` and `$(cd p; …)` no longer load `.envrc`. Top-level interactive precmd and chpwd are unchanged. | nothing-to-do | — | `shell_zsh.go` at v2.38.2. No `.envrc` on the host. The Claude Code shell snapshot has 0 `direnv` matches, so the agent Bash tool is unaffected. The spec scenario (`openspec/specs/zsh-aliases/spec.md:115`) still holds. |
| 3 | zsh hook runs `direnv export zsh` *before* `trap '' SIGINT`, so Ctrl-C can now interrupt a slow `.envrc` (direnv/direnv#1479). `localtraps` keeps existing traps (direnv/direnv#1621). Upstream direnv/direnv#1653 (open): after Ctrl-C the load restarts at the next prompt. The report is for bash; the zsh hook has the same order. | nothing-to-do (watch) | — | Source fact at v2.38.2. **zsh behaviour UNVERIFIED.** The repo has no SIGINT trap in the zshrc (rg). |
| 4 | zsh hook at 2.38.2 assigns `vars=…` without `local`, creating a global `vars` in every interactive shell. Fixed on master (direnv/direnv#1638), not released. | nothing-to-do | — | rg: no `WARN_CREATE_GLOBAL`, no `$vars` in the zshrc, dot_config or dot_local |
| 5 | Bash used for the stdlib is resolved as: `direnv.toml bash_path`, then `$DIRENV_BASH`, then the compile-time `main.bashPath`, then `exec.LookPath("bash")`. The formula passes `BASH_PATH=#{formula_opt_bin("bash")}/bash` (an opt symlink). Unchanged between 2.37.1 and 2.38.2. On the work Mac, the `/bin/bash` 3.2 that shadows brew bash on PATH therefore never reaches the stdlib. The stdlib needs bash 4+ (`local -A` in `use_nix`). Residual: scripts an `.envrc` runs via `#!/usr/bin/env bash` still get 3.2 there. | nothing-to-do | — | `config.go` at both tags (identical block); `GNUmakefile` `-X main.bashPath`; host `direnv status` shows `bash_path /usr/local/opt/bash/bin/bash` |
| 6 | stdlib splits `eval "$(cmd)"` into `local x; x="$(cmd)"; eval "$x"` (direnv/direnv#1505, direnv/direnv#1624). A failing substitution now stops the `.envrc`, but only under `strict_env`/`set -e`. | nothing-to-do | — | stdlib diff. We set no `strict_env`. |
| 7 | `DIRENV_LOG_FORMAT` is now honoured without a `direnv.toml`; before 2.38 it was read only inside the toml branch (direnv/direnv#1475). `log_format = "-"` silences status logs (direnv/direnv#1476). | nothing-to-do (candidate B) | — | `config.go` diff |
| 8 | Fixes: unload when `.envrc` is deleted (#1562); `reload` works after `deny` (#1543); "unloading" is printed only when the environment actually changes (#1592); no hang on processes the `.envrc` forks (#1527); values over 64 KB (#1625); malformed env entries are skipped with a warning instead of a panic (#1496). All direnv/direnv. | nothing-to-do | — | release notes plus `rc.go`, `cmd_export.go` and `env.go` diffs |
| 9 | Building needs go ≥ 1.26 (direnv/direnv#1623) | nothing-to-do | — | host go 1.27.4 |
| 10 | Windows asset rename; pwsh, fish, nix, guix and flox fixes; fish `vendor_conf.d` hard-codes the Cellar path (direnv/direnv#1639) | nothing-to-do | — | none of these is used here |
| 11 | bash 016–020 | nothing-to-do | — | table above |
| 12 | Brew-bash users in the repo, outside direnv: `dot_local/bin/executable_mdview` is the only `#!/usr/bin/env bash` script. It gets brew bash on this host and `/bin/bash` 3.2 on the work Mac, and it has no bash-4 features and no heredocs. Every `run_*` script and the other `dot_local/bin` scripts use `#!/bin/bash`; the install script calls itself "bash 3 compatible". The `modify_` scripts use `#!/bin/sh`. Child `bash` calls resolve through PATH: `bash "$tmp"` for the plannotator installer (`dot_zshrc.tmpl`) and `curl … \| bash` for the opencode, nvm and twg installers. They get brew bash here and 3.2 on the work Mac. | nothing-to-do | — | rg for shebangs and bash-4 constructs (`declare -A`, `mapfile`, `${x,,}`, `local -n`, `wait -n`, `[[ -v`) |

Nothing is classified as adopt, simplify or remove-workaround. The repo keeps no direnv workaround: `git log -S direnv` shows only add, freeze and doc commits.

## Config values equal to defaults

None. The repo and the host set no direnv config: no `direnv.toml`/`config.toml`, no `~/.config/direnv`, no `direnvrc`/`lib/`, no `DIRENV_*` env. The only line is `dot_zshrc.tmpl:426`, `command -v direnv &>/dev/null && eval "$(direnv hook zsh)"`.

Defaults at v2.38.2 (`internal/cmd/config.go`, `log.go`), for reference:
- `warn_timeout` 5s
- `hide_env_diff`, `disable_stdin`, `strict_env`, `load_dotenv`: false (zero values; set only from the toml)
- `log_format`: `"direnv: %s"`

`tomlGlobal` is byte-identical between the two tags, so there are no new toml keys in range. The only new value is `"-"` for `log_format`.

## Candidates worth a decision

- **A. Keep or drop direnv.**
  - This host has no `.envrc`, no allow DB (`~/.local/share/direnv` is absent) and no toml.
  - The hook still forks `direnv export zsh` at every prompt.
  - On Intel the upgrade now costs two source builds (direnv and bash).
  - Dropping touches:
    - `run_onchange_install-packages.sh.tmpl:171` plus the info lines at 2738/2834/2836
    - `.chezmoitemplates/brew-versions:23`
    - `dot_zshrc.tmpl:426`
    - `README.md:44`
    - `openspec/specs/zsh-aliases/spec.md` (the "direnv hook with guard" and "direnv as brew dependency" requirements)
    - `openspec/specs/cli-tool-expansion/spec.md:14`
    - `tests/install-script.test.ts:211`
  - lazygit's `.envrc` loading (2026-08 exploration) would become moot.
- **B. Quiet the logs (only if A = keep).**
  - Option 1: `export DIRENV_LOG_FORMAT=` in `dot_zshrc.tmpl`. Works without a toml only from 2.38 on.
  - Option 2: a new `dot_config/direnv/direnv.toml` with `log_format = "-"` and/or `hide_env_diff = true`.
  - Effect: no "direnv: loading … +VAR" lines.
- **C. 1Password Environments as a `.env` FIFO** (direnv/direnv#1557, direnv/direnv#1591).
  - `dotenv <path>` or `load_dotenv = true` can now read a named pipe, and FIFOs are not watched, so there is no reload loop.
  - Gives per-project secrets with no plaintext `.env`. `op` 2.41.0 is already installed.
  - Lands in project `.envrc` files; add a toml only if `load_dotenv` is chosen.
- **D. `layout uv`** (direnv/direnv#1594). Runs `uv sync --frozen` and activates `.venv` on each reload. Lands in a project's `.envrc`, not in dotfiles. uv is in BREW_PACKAGES.
- **E. `require_allowed <files>`** (direnv/direnv#1530). The `.envrc` asks for re-approval when lockfiles change. Per project.
- **F. `DIRENV_DISABLE=1`** (direnv/direnv#1048). Would freeze direnv in a shell. Low value today, because agent paths never run the hook: aoe execs claude directly, and the Claude Code snapshot has no hook.
- Also arriving, with nothing to decide: `direnv prune` drops outdated hashes, multi-line `.env` values, `layout pixi`, `DIRENV_EXE_PATH`.

## Formula/build facts (Intel x86_64, macOS 15)

**direnv** (`Formula/d/direnv.rb`)
- 2.38.2, no revision. Build dependency: `go`. Runtime dependency: `bash`. HEAD-only build dependency: `go-md2man`.
- `deny_network_access!` plus `fetch` (`go mod download`).
- `CGO_ENABLED=1` on mac, which gives `-linkmode=external` and needs CLT (present).
- `make install PREFIX=… BASH_PATH=#{formula_opt_bin("bash")}/bash`, which on Intel is `/usr/local/opt/bash/bin/bash`. Because that is the opt path, later bash upgrades need no direnv rebuild.
- Installs the binary, man pages and `share/fish/vendor_conf.d/direnv.fish`. No zsh completions.
- Bottles: `arm64_golden_gate`, `arm64_tahoe`, `arm64_sequoia`, `arm64_linux`, `x86_64_linux`. **No x86_64 macOS bottle, so it builds from source.** The Intel `sonoma`/`ventura` keys were dropped at the 2.38.1 bottle commit 8c25741dea.

**bash** (`Formula/b/bash.rb`)
- 5.3.20 = the 5.3 tarball plus patches 001–020 (`:p0`, `:cherry_pick`).
- Dependencies: `ncurses`, `readline`, `gettext` (mac). All are installed at their current stable.
- Built with `-DSSH_SOURCE_BASHRC`, `DEFAULT_LOADABLE_BUILTINS_PATH` (the caveat prints it) and `--with-installed-readline`.
- Sets `bash_cv_func_strchrnul_works=no`, which applies here because the host runs Sequoia.
- `deny_network_access!`.
- **No x86_64 macOS bottle, so it builds from source.** The `sonoma` key was dropped at e02ec95ad0.

**Upgrade mechanics**
- `brew upgrade direnv` also upgrades the outdated `bash` dependency.
- bash is unpinned, so any global `brew upgrade` lands 5.3.20 whatever is decided for direnv. That is a fact, not a recommendation to pin: every transitive dependency runs unpinned.
- Open shells call `/usr/local/bin/direnv` (SelfPath), so they pick up the new binary at once. They keep the old hook text until a new shell starts, which is harmless.

## Open questions for the owner

1. Keep direnv, or drop it (candidate A)? It is unused on this host.
2. Does the work Mac or any project use `.envrc`? There, `direnv status | grep bash_path` should print `/opt/homebrew/opt/bash/bin/bash`.
3. Accept two Intel source builds now, or defer the upgrade along with the other source-built formulae?
4. `docs/manual.html` has no direnv entry. Is that intended?
