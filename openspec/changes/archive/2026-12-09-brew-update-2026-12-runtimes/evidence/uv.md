# uv 0.12.13 → 0.13.13: upstream review (brew update 2026-12, group 10 "Runtimes")

Read-only review, 2026-12-09. Intel reference host runs 0.12.13 (Homebrew, built from source). The work Mac runs 0.12.15 (Homebrew bottle). The snapshot candidate was **0.13.12**. Items from **0.13.13** are marked *past the snapshot*.

Sources: all 25 GitHub release bodies, 0.12.14 → 0.13.13 (`gh release view`), saved verbatim under `/private/tmp/claude-501/s/469604609902/scratchpad/evidence/uv-raw/`. The linked PRs read are listed per finding. The three security advisories were read through `gh api repos/astral-sh/uv/security-advisories/...`. Other sources:

- uv docs diffed at tag 0.12.13 against 0.13.13: `python-versions.md`, `tools.md`, `cache.md`, `storage.md`, `guides/tools.md`, `guides/scripts.md`, `configuration-files.md`.
- `crates/uv-static/src/env_vars.rs` and `crates/uv-cache/src/lib.rs`, diffed between the same tags.
- homebrew-core `Formula/u/uv.rb` history, 2026-09-01 → now, with the formula diff from `ccf54b8efa` (0.12.13 bottle) to `576188b5c9` (0.13.13 bottle).
- There is no 0.13 migration guide: `docs/guides/migration/` holds only the pip guides. The 0.13.0 release body is the whole migration text.

## 1. Per-release table

| version | date | what I read | findings for us |
|---|---|---|---|
| 0.12.14 | 2026-09-15 | full notes; PRs [#21559](https://github.com/astral-sh/uv/pull/21559), [#21565](https://github.com/astral-sh/uv/pull/21565), [#17110](https://github.com/astral-sh/uv/pull/17110) | Exit codes reclassified (1 = expected failure, 2 = operational/internal). Error-chain rendering changed. Under `--quiet`, the managed-Python fallback warning is now suppressed. Inside an environment, `bin/python` is preferred over `bin/python3`. Interrupted downloads resume. All nothing-to-do. |
| 0.12.15 | 2026-09-15 | full notes | Fixes a 0.12.14 regression in symlinked install destinations and `pip install --target .`. Nothing-to-do. The work Mac runs this version. |
| 0.12.16 | 2026-09-17 | full notes | Hashes supplied by the index are now verified (hardening). Azure SAS redaction. Pyodide versions added. Nothing-to-do. |
| 0.12.17 | 2026-09-18 | full notes | `required-environments` and Darwin baseline fixes. Nothing-to-do. |
| 0.12.18 | 2026-09-22 | full notes; GHSA-2cv4-cqwr-gwf7 | Windows-only path traversal: not applicable. Adds `uv pip install/sync --check` and `--output-format json`. Nothing-to-do. |
| 0.12.19 | 2026-09-24 | full notes | PyPy and GraalPy updates, preview features. Nothing-to-do. |
| 0.12.20 | 2026-09-28 | full notes | `XDG_CONFIG_DIRS` search no longer stops at empty entries. Panic fixes in `uv python list/upgrade`. Nothing-to-do. |
| 0.12.21 | 2026-09-29 | full notes | Managed CPython moves to OpenSSL 3.5.9. Feeds F2. |
| 0.12.22 | 2026-10-01 | full notes | **MSRV 1.97, toolchain 1.99** ([#22121](https://github.com/astral-sh/uv/pull/22121)). New CPython patch releases. New `UV_PYTHON_ARCH`. `uv tool audit` now errors offline (preview). See section 4. |
| 0.12.23 | 2026-10-03 | full notes | CPython 3.15.0rc3. `frozen-lockfile` preview. Nothing-to-do. |
| 0.12.24 | 2026-10-08 | full notes | `uv cache prune` now removes orphaned build environments. `UV_NO_CACHE/UV_OFFLINE/UV_SYSTEM_CERTS=false` now override config. Script environments honor exact managed patch pins. Nothing-to-do. |
| **0.13.0** | 2026-10-09 | full notes and Breaking section; PRs [#22094](https://github.com/astral-sh/uv/pull/22094), [#22096](https://github.com/astral-sh/uv/pull/22096) | **Python 3.15 is the default stable version.** `tar-codec` is the default tar backend. The distutils patch is dropped on Python 3.10+. Cache entry format changed. Four constraint, requirement-file and Windows ARM64 breaks do not apply to us. See F3, F4, F5. |
| 0.13.1 | 2026-10-14 | full notes; PRs [#22495](https://github.com/astral-sh/uv/pull/22495), [#22516](https://github.com/astral-sh/uv/pull/22516), [#22498](https://github.com/astral-sh/uv/pull/22498) | Restores sdists containing hard links (a tar-codec regression). Tool and Python uninstall no longer deletes sibling files. Fixes for concurrent tool installs and atomic file writes. CPython 3.16.0a1. Nothing-to-do. |
| 0.13.2 | 2026-10-19 | full notes | Fixes URL-credential leaks in diagnostics and persisted metadata. Retries dropped GET/HEAD requests. macOS binaries get `sh.astral.*` signing IDs (upstream binaries only). Nothing-to-do. |
| 0.13.3 | 2026-10-20 | full notes | `uv export` performance. Nothing-to-do. |
| **0.13.4** | 2026-10-20 | full notes; **GHSA-hq85-5cpj-mr62 (high)** | The compromised emSign root is removed from uv's bundled CA store. **Security: F1.** |
| **0.13.5** | 2026-10-21 | full notes | Managed CPython rebuilt on 3.15.1, 3.14.9 and 3.13.17 (pbs 20261021), with pip 26.2.2 and certifi 2026.10.19. The notes say "run `uv python upgrade`". **F2.** |
| 0.13.6 | 2026-10-26 | full notes | CPython 3.11.18, 3.12.16, 3.13.18, 3.14.10 and 3.15.2. `uv python upgrade` keeps free-threaded variants. PEP 723 scripts without dependencies reuse an environment. Faster tool-receipt parsing, with no format change. |
| 0.13.7 | 2026-11-03 | full notes | `uvx` accepts CPython builds with local version identifiers. Nothing-to-do. |
| 0.13.8 | 2026-11-12 | full notes; PR [#23123](https://github.com/astral-sh/uv/pull/23123) | Concurrent `uvx` or `uv run --with` calls share one environment build. Plaintext credential files become 0600. Managed CPython gets pip 26.3, zlib 1.4 and Expat 2.10.0 (F2). |
| 0.13.9 | 2026-11-17 | full notes | **MSRV 1.98** ([#23263](https://github.com/astral-sh/uv/pull/23263)). Rejects wheels served under another package name. Section 4. |
| **0.13.10** | 2026-11-24 | full notes; **GHSA-vjvj-3m3f-fgmm (low)** | Rejects ZIP size differentials. `webpki-root-certs` 1.0.12. Rebuilt managed CPython builds. Re-queries interpreters when the macOS version changes. F1 and F11. CI currently pours this version. |
| 0.13.11 | 2026-12-01 | full notes | Credentials chosen by the most specific path prefix. Preview: `uv check` and ty. Nothing-to-do. |
| 0.13.12 | 2026-12-01 | full notes | Managed CPython 3.11–3.16 rebuilt with **OpenSSL 3.5.10** (F2). **This is the snapshot candidate.** |
| 0.13.13 | 2026-12-04 | full notes | *Past the snapshot.* Adds wasm32 targets. Preview work on proxy indexes and `UV_PROXY_INDEX`. Redacts CloudFront and GCS signing credentials. Stops registries from requesting Sigstore credentials. Nothing breaking. Nothing-to-do. |

## 2. Findings by importance

### F1. GHSA-hq85-5cpj-mr62: compromised emSign root in the bundled CA store (adopt: take the upgrade)
- **Evidence:** https://github.com/astral-sh/uv/releases/tag/0.13.4 and https://github.com/astral-sh/uv/security/advisories/GHSA-hq85-5cpj-mr62 (high, CVE-2026-119327, affects every version `<0.13.4`). The advisory says users are affected "if they use uv's bundled CA certificates, which are used by default". 0.13.10 bumps `webpki-root-certs` again, to 1.0.12.
- **Our exposure, verified:** the Homebrew formula builds with default features (`cargo install *std_cargo_args`). There is no `~/.config/uv`. No `UV_*` appears in the shell rc files, `~/.claude.json`, `~/.codex/config.toml`, `~/.config/opencode` or `~/.junie/mcp`. Every uv network call (the `--with tomlkit` fetch and `uv tool install`) therefore trusts the bundled store. Both hosts (0.12.13 and 0.12.15) are vulnerable.
- **Lands:** `.chezmoitemplates/brew-versions:53` (`"uv|0.12.13"`), bumped to 0.13.12 or 0.13.13, then applied with `brew-upgrade-pinned uv` (`dot_zshrc.tmpl:347`). Applies on both hosts.
- **Verify after:** `uv --version` ≥ 0.13.4 on both hosts.
- **Related:** GHSA-vjvj is covered by the same upgrade; see F11.

### F2. Managed CPython security rebuilds only reach us through `uv python upgrade` (adopt; host action)
- **Evidence:** https://github.com/astral-sh/uv/releases/tag/0.13.5 says verbatim "After upgrading uv, run `uv python upgrade` to install the updated builds. Virtual environments pinned to an older Python patch version do not switch". The rebuilds cover certifi 2026.10.19 and pip 26.2.2 (0.13.5), OpenSSL 3.5.9 (0.12.21) and 3.5.10 (0.13.12), and zlib 1.4 and Expat 2.10.0 (0.13.8).
- **Host state, verified on Intel:** `uv python list --only-installed` shows managed 3.14.6, 3.12.13 and 3.11.14. claude-swap's environment links to the minor-version directory `~/.local/share/uv/python/cpython-3.14-macos-x86_64-none`, so it follows an upgrade automatically. That matches the "Minor version directories" section of `docs/concepts/python-versions.md`. claude-monitor and specify-cli link to the **patch** directory `cpython-3.11.14-macos-x86_64-none`, so `uv python upgrade` will not move them. specify-cli's environment also carries `certifi-2025.10.5`, which predates the certifi release that removed the root.
- **Work Mac:** not inspected. It has managed 3.13.15, 3.12.0 and 3.11.14 (3.12.0 is very old) and tools prek, specify-cli and claude-swap.
- **Lands:** live host config, outside chezmoi. claude-monitor and specify-cli are not in the repo (grep verified), so they are pure host items: `uv tool upgrade specify-cli`, or a reinstall against a minor-linked Python.
- **Verify after:** `uv python list --only-installed` shows 3.14.10 and its siblings. `readlink ~/.local/share/uv/python/cpython-3.14-macos-x86_64-none` points at the new patch. `cswap --version` still works.

### F3. 0.13.0: Python 3.15 becomes the default download (upstream breaking; nothing-to-do on hosts, CI already affected and green)
- **Evidence:** https://github.com/astral-sh/uv/releases/tag/0.13.0, Breaking section. It "affects Python downloads when no version is requested". uv "continues to use compatible Python installations that are already present".
- **(a) The `uv run --no-project` sites are unaffected.** `dot_config/private_agent-of-empires/modify_private_config.toml:161,163`, `dot_config/opencode/modify_private_cli.json:39,41`, `dot_claude/modify_settings.json.tmpl:498,500` and `dot_junie/mcp/modify_mcp.json.tmpl:137,139` all pass no version, so discovery picks the newest *managed* interpreter. `python-preference = managed` is the default (`python-versions.md`:412 at 0.13.13), and that section did not change between the tags. Measured on Intel 0.12.13 from a non-project directory: `uv python find --no-python-downloads` returns `~/.local/share/uv/python/cpython-3.14-macos-x86_64-none/bin/python3.14`, which beats Homebrew's python@3.15 3.15.2. 0.13 only changes what gets downloaded when nothing matches. A fresh host would now download 3.15.
- **(b) `uv tool install --managed-python --force`** (`run_onchange_install-packages.sh.tmpl:505`) shows no semantic change in any release note. On a fresh host it now gets 3.15. **Verified in CI:** run 48268077666 (macos-26, `ci.yml:29-30`) poured `uv 0.13.10.arm64_tahoe`, downloaded `cpython-3.15.2-macos-aarch64-none` and installed claude-swap 1.2.0. pyobjc-core and pyobjc-framework-cocoa 13.1 came from wheels, `rumps==0.4.0` was built from its sdist, and the test job passed. On the existing hosts the reinstall path is skipped, because `claude_swap_install_satisfied` (`run_onchange_install-packages.sh.tmpl:533`) short-circuits. A reinstall would happen only on a pin bump, and on Intel it would then pick managed 3.14.6 (inferred from the discovery order above).
- **Verify after:** `cswap --version` and `cswap menubar --service-status` unchanged. No 3.15 managed download appears in `~/.local/share/uv/python` unless someone runs a bare `uv python install`.

### F4. Cache format bump: old buckets go dangling (nothing-to-do in repo; host follow-up)
- **Evidence:** https://github.com/astral-sh/uv/releases/tag/0.13.0 says "uv may download or rebuild dependencies after upgrading". Source diff of `crates/uv-cache/src/lib.rs` between the tags: `sdists-v9→v11`, `simple-v25→v28`, `wheels-v6→v8`, `interpreter-v4→v6`, `flat-index-v5→v7`, `git-v0→v2`, `python-v0→v1`, `osv-v0→v1`. `archive-v0` and `environments-v2` are unchanged.
- **Intel today:** `~/.cache/uv` is 548M, of which `archive-v0` is 522M, `sdists-v9` 17M and `simple-v25` 8.9M. `environments-v2` is empty.
- **(d) Locations are unchanged.** The `storage.md` and `cache.md` diffs are wording only.
- **Lands:** live host.
- **Verify after:** the first `chezmoi apply` must run online, because the AoE `--with 'tomlkit==0.15.1'` environment has to re-fetch through the new buckets. Offline, the script fails closed with a non-zero exit, as its header (lines 28-33) describes. Then run `uv cache prune`. In 0.13.13 source, `Cache::prune` deletes top-level directories that are not current buckets, so it removes the four dangling ones. Whether it also frees the `archive-v0` entries that only `wheels-v6` referenced is **inferred**, not measured.

### F5. 0.13.0: `tar-codec` is the default archive backend (upstream breaking; nothing-to-do, escape hatch noted)
- **Evidence:** https://github.com/astral-sh/uv/releases/tag/0.13.0 ([#22094](https://github.com/astral-sh/uv/pull/22094)). The new backend validates more strictly. 0.13.1 restored hard-link and long-name support ([#22516](https://github.com/astral-sh/uv/pull/22516), [#22522](https://github.com/astral-sh/uv/pull/22522)). The opt-out is `UV_LEGACY_TAR_BACKEND=1`.
- **Our touch point:** claude-swap's `rumps==0.4.0` is an sdist. CI built it under 0.13.10 without error (verified in the log).
- **Lands:** none today (tool-internal). If a future claude-swap pin brings an sdist that fails extraction, the fix is `UV_LEGACY_TAR_BACKEND=1` at `run_onchange_install-packages.sh.tmpl:505`, not a pin.
- **Verify after:** none needed on the hosts, because claude-swap is not reinstalled (F3). CI already covers this path.

### F6. Exit-code reclassification and error rendering, 0.12.14 (nothing-to-do)
- **Evidence:** [#17110](https://github.com/astral-sh/uv/pull/17110). Expected failures now exit 1 and operational failures exit 2; earlier exit statuses were inconsistent. Final errors stay visible with `-q` and are hidden with `-qq`.
- **Our usage, verified:** all four modify scripts and `install_claude_swap` branch only on zero versus non-zero. The `modify_settings` header requires "Exactly one `--quiet`", and that still holds. `tests/claude-swap.test.ts:137` stubs uv, so those tests say nothing about real uv.
- **Lands:** none.
- **Verify after:** nothing beyond F7.

### F7. `--quiet` and stdin/stdout (nothing-to-do)
- [#21565](https://github.com/astral-sh/uv/pull/21565): the managed-Python download fallback warning bypassed `--quiet` before and now respects it. That only reduces stderr. No release in the range changes how `uv run` forwards stdin, stdout or exit status.
- **Verified in CI:** `tests/claude-auto-compact.test.ts:18,68-78` runs the rendered `modify_settings.json.tmpl` through `/bin/sh` with an inherited PATH, so it uses real uv 0.13.10. With `{}` on stdin it asserts that stdout holds `autoCompactWindow: 500000`. Only the Python merge can produce that key; the uv-absent passthrough would emit `{}`. The test passed in run 48268077666. `tests/claude-settings-hooks.test.ts:41` uses the same harness, but its convergence cases would pass even without uv, so it is not cited as proof.
- **Lands:** none (tool-internal).
- **Verify after:** on Intel, run `chezmoi diff` after the upgrade. It must be empty for `~/.claude/settings.json`, `~/.config/agent-of-empires/config.toml`, `~/.config/opencode/cli.json` and `~/.junie/mcp/mcp.json`, with nothing on stderr from uv.
- **Not covered by CI:** the AoE script and the opencode script (no test references them). Their behavior on 0.13 is **inferred** from the identical invocation pattern.

### F8. Tool receipts and environments (nothing-to-do)
- No receipt-format or environment-layout change appears in the range. [#22885](https://github.com/astral-sh/uv/pull/22885) only speeds up receipt parsing. The distutils `.pth` omission ([#22096](https://github.com/astral-sh/uv/pull/22096)) applies only to *new* environments.
- The current receipt at `~/.local/share/uv/tools/claude-swap/uv-receipt.toml` holds only requirements and entrypoints.
- `claude_swap_menubar_ready` reads the `cswap` shebang (`#!…/tools/claude-swap/bin/python`). Nothing in the range changes the shebangs uv writes. [#21559](https://github.com/astral-sh/uv/pull/21559) changes only which executable discovery prefers inside an environment.
- **No reinstall is needed because of 0.13.** The reinstall need for specify-cli and claude-monitor comes from F2, not from uv.
- **Lands:** none.
- **Verify after:** `uv tool list` still shows all three tools on Intel. `claude_swap_install_satisfied` still returns true, so `chezmoi apply` logs "already installed, skipping".

### F9. Smaller behavior changes touching our paths (nothing-to-do)
- 0.13.10 (#23214-#23216): uv re-queries cached interpreter info when the macOS version or `pyvenv.cfg` changes. This helps after macOS point updates on Intel.
- 0.13.8 ([#23123](https://github.com/astral-sh/uv/pull/23123)): concurrent `uv run --with` processes share one environment build. `chezmoi apply` runs modify scripts one after another, so we gain nothing.
- 0.13.1 ([#22495](https://github.com/astral-sh/uv/pull/22495)): uninstalling the last tool no longer deletes files beside the tools directory.
- 0.13.8: plaintext credential files become 0600. We do not use `uv auth`.
- **Evidence:** https://github.com/astral-sh/uv/releases/tag/0.13.10, https://github.com/astral-sh/uv/releases/tag/0.13.8, https://github.com/astral-sh/uv/releases/tag/0.13.1.
- **Lands:** none.
- **Verify after:** nothing.

### F10. The CI pin differs from the freeze (nothing-to-do now; decision in candidate 3)
- `ci.yml:29` runs an unpinned `brew install uv`, so CI has tested 0.13.10 while both hosts run 0.12.x. Right now this was useful as an early warning: CI already ran claude-swap on 3.15. It also means CI does not test the frozen version.
- **Evidence:** run 48268077666, step "Install test prerequisites": `Pouring uv--0.13.10.arm64_tahoe.bottle.tar.gz`.
- **Lands:** `.github/workflows/ci.yml:29`, only if candidate 3 is accepted.
- **Verify after:** nothing.

### F11. GHSA-vjvj-3m3f-fgmm: ZIP payload obfuscation (adopt: covered by the F1 upgrade)
- **Evidence:** https://github.com/astral-sh/uv/releases/tag/0.13.10 and https://github.com/astral-sh/uv/security/advisories/GHSA-vjvj-3m3f-fgmm (low). Affects uv 0.1.29 through 0.13.9. Exploitation requires installing an attacker-controlled distribution.
- **Metadata mismatch:** the release note says 0.13.10 fixes it, but the advisory lists the patched range as `>0.13.10`, not `>=0.13.10`. Both targets (0.13.12 and 0.13.13) satisfy either reading.
- **Lands:** the same freeze-row bump as F1 (`.chezmoitemplates/brew-versions:53`).
- **Verify after:** same as F1.

### (e) Config and env var renames or removals: none that affect us
Source diff of `crates/uv-static/src/env_vars.rs`:
- **Removed:** only the internal `UV_TEST_*` variables, renamed to `UV_INTERNAL__TEST_*`.
- **Added:** `UV_PYTHON_ARCH`, `UV_LEGACY_TAR_BACKEND`, `UV_REQUIRE_BUILD_HASHES`, `UV_PROXY_INDEX`, `UV_DEFAULT_INDEX_IS_PROXY`, `UV_GRAALPY_INSTALL_MIRROR`, `UV_PYODIDE_INSTALL_MIRROR`.
- **Deprecated** both before and after: `UV_INDEX_URL`, `UV_EXTRA_INDEX_URL`, `UV_NATIVE_TLS`.

We set none of these. Neither the repo grep (`--hidden`, `.git` and node_modules excluded) nor the host config grep found any `UV_*`. The repo grep found only the call sites listed in F3 and `ci.yml:29-30`. The single exception is doc text naming `uv tool install -U llmfit` as a fallback: `run_onchange_install-packages.sh.tmpl:2741`, `openspec/specs/llmfit-install/spec.md:119` and `openspec/specs/cli-tool-expansion/spec.md:286`. `-U` is unchanged in the range.

### (c) Managed-Python downloads, default version, deprecations, upgrade automation
- **Default:** 0.13.0 makes 3.15 the default stable version, for downloads only (F3).
- **New versions in range:** CPython 3.10.22, 3.11.17 and 3.11.18, 3.12.15 and 3.12.16, 3.13.16 to 3.13.18, 3.14.8 to 3.14.10, 3.15.0rc3, 3.15.0 to 3.15.2, 3.16.0a1 and 3.16.0a2. Also PyPy, GraalPy and Pyodide updates. The builds were also rebuilt for OpenSSL, certifi, pip, zlib and Expat (F2).
- **Deprecations:** no patch versions or minors are deprecated or removed. The only removal is that uv no longer publishes Docker images for 3.9 and 3.10 (0.13.5), which does not apply to us.
- **Upgrade automation:** none added. `uv python upgrade` only got fixes: 0.12.20 stops a panic on unrecognized implementation directories, and 0.13.6 keeps free-threaded and other variants.
- **Install safety:** 0.12.14 stops `uv python install` from overwriting valid unmanaged relative symlinks.
- **Lands:** live host (`uv python upgrade`, F2) and candidate 1.

### (f) Security, summary
| Item | Severity | Applies to us | Note |
|---|---|---|---|
| GHSA-hq85 | high | yes | Fixed in ≥0.13.4. F1. |
| GHSA-vjvj | low | yes | Fixed in 0.13.10 or later, depending on the reading. F11. |
| GHSA-2cv4 | medium | no | Windows only. |
| Managed CPython rebuilds | n/a | yes | F2. |

Hardening with no action needed: index-supplied hash verification (0.12.16), credential-leak fixes (0.13.2 and 0.13.13), wheel name checks (0.13.9), 0600 credential files (0.13.8).

### Other repos (verified by grep)
With `--hidden` and node_modules excluded, DATF, monolab and knowledge have no uv usage. The only hit in knowledge is Node's `UV_TCP_REUSEPORT`, a false positive. agentic-task's only hits are in the Beads tracker's `issues.jsonl`. No `uv.lock`, `pyproject.toml` or `uv.toml` exists anywhere under ~/WebstormProjects (depth 7, node_modules excluded).

## 3. Candidates (decisions for the owner)

1. **Scripted `uv python upgrade`.** The command predates the range, but 0.13.5 and 0.13.12 make it the only way to receive CPython, OpenSSL and certifi fixes. It could be a step in `update-extra` (`dot_zshrc.tmpl` around line 367) or a post-upgrade note.
2. **Prebuilt upstream x86_64 binary for Intel.** 0.13.13 ships `uv-x86_64-apple-darwin.tar.gz` with a `.sha256`. The llmfit precedent (`run_onchange_install-packages.sh.tmpl:155-159`) already avoids an Intel Rust build the same way. Today every uv bump means a full cargo build on the tight-disk Intel. This conflicts with the "brew freeze" rule, so it is a real decision.
3. **Pin uv in CI** (`ci.yml:29`) to the frozen version, or keep it unpinned on purpose as a canary (F10).
4. **`tool-install-locks` (preview).** It resolves tool environments through a lock; 0.12.20 and 0.13.1 fixed it. It could freeze claude-swap's 13 floating transitive dependencies, which the CI log shows (pyobjc 13.1, textual 8.2.8 and others). The same reasoning as the AoE `tomlkit` pin applies. Its semantics were not fully read, so read them before adopting.
5. **`uv tool audit` (preview).** It would scan tool environments for CVEs, alongside the existing osv gate. It would have flagged specify-cli's old certifi if that is in OSV (not checked).
6. *(Not new in range; only perf in 0.13.6.)* **PEP 723 inline metadata** in the AoE `merge.py` heredoc would write the `tomlkit==0.15.1` pin once for both invocations. That removes the "split pin" hazard the header warns about (lines 17-19) and, per `guides/scripts.md`, makes `--no-project` unnecessary. This would be a simplify, but nothing in this range requires it.
7. Not interesting for us: `UV_PYTHON_ARCH`, `uv pip --check/--output-format json`, `--require-build-hashes`, proxy indexes, wheel variants, `uv check`/ty.

## 4. Intel source build
- **Formula delta, 0.12.13 → 0.13.13** (homebrew-core `ccf54b8efa`..`576188b5c9`):
  - No dependency changes. Still `depends_on "pkgconf" => :build`, `"rust" => :build` and `uses_from_macos "python" => :test`, plus `"bzip2"` and `"xz"`.
  - `def fetch` switched to `std_cargo_fetch_args` (`ecbf9cf6c9`).
  - jemalloc was dropped, Linux only (`12baf2c7e5`).
  - `manifest_sha256` was added to the bottle block.
- **No x86_64 macOS bottle at any version in the range.** Bottles exist for `arm64_golden_gate`, `arm64_tahoe`, `arm64_sequoia` and the Linux targets. Intel builds from source, as expected.
- **`arm64_sonoma` was dropped starting at the 0.12.14 bottle** (`3e583b447f`). If the work Mac runs Sonoma, it already compiles uv. **Unverified:** check its `INSTALL_RECEIPT.json` `poured_from_bottle` value.
- **Rust:**
  - MSRV moved from 1.96.0 to **1.98.0** (`Cargo.toml` `rust-version`; 1.97 in 0.12.22, then 1.98 in 0.13.9). Local `rust 1.99.1` satisfies it.
  - uv's `rust-toolchain.toml` now says 1.100.0. That is a rustup file and Homebrew's cargo ignores it (**inferred**).
  - homebrew-core `rust` is now **1.100.1**, with **no x86_64 macOS bottle**.
  - Homebrew 7.0.20's `formula_installer.rb` (lines 816-841) keeps an outdated build dependency when its install receipt records a matching `compatibility_version`. Intel's rust 1.99.1 receipt says `poured_from_bottle: false` and `compatibility_version: 1`. So `brew-upgrade-pinned uv`, which is a bare `brew upgrade uv` (`dot_zshrc.tmpl:347-365`), should reuse rust 1.99.1 instead of rebuilding rustc. This is **inferred from source**, not tested.
  - A general `brew upgrade` would rebuild rust from source, because rust is not pinned.
- **Verify after:** watch `brew upgrade uv` output for a `rust` upgrade. Check free disk before starting: the cargo target directory for uv is several GB (not measured).

## Verified vs inferred
- **Verified:**
  - All 25 release bodies, the 3 advisories, the formula and its history, the rust formula.
  - Cache bucket and env-var source diffs, and the doc diffs.
  - Host state: tool environment links, certifi in specify-cli, `uv python find` result, cache sizes, rust receipt, no UV config.
  - CI log on 0.13.10 and the `claude-auto-compact` merge assertions.
  - Repo and workspace greps (with `--hidden`).
- **Inferred:**
  - That the AoE and opencode scripts behave on 0.13 like the CI-tested settings script.
  - That a Homebrew upgrade keeps rust 1.99.1.
  - That `rust-toolchain.toml` is ignored.
  - That a pin-bump reinstall on Intel picks managed 3.14.6.
  - Whether `uv cache prune` reclaims `archive-v0`.
  - The work Mac's macOS version and bottle status.
