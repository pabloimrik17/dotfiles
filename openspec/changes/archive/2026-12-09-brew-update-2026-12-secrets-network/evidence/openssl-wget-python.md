# wget / openssl@3 / openssl@4 / python@3.14 — brew update 2026-12, group 9 (Secrets and network), review

Read-only review, 2026-12-08. Intel host = this machine (x86_64, macOS 15.8.3, brew 7.0.20-12-g620889d). Work Mac not reachable; its facts are the ones given in the task unless marked.

## Verdict

| #   | Finding                                                                                                                                                                                                                                                   | Class         | Lands                                                  |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- | ------------------------------------------------------ |
| 1   | wget 1.25.0_2 = OpenSSL 4 backport + libpsl; no macOS x86_64 bottle → Intel builds from source                                                                                                                                                            | adopt         | dotfiles (`.chezmoitemplates/brew-versions` row), tool |
| 2   | Installed openssl@3 3.6.4 is EOL (3.6 EOL 2026-11-01) and misses two security batches. Fix: remove it after wget moves to openssl@4. Then clean up the dangling `opt/openssl@3.6` alias link (source reading) and the leftover `/usr/local/etc/openssl@3` | breaking      | live host (both)                                       |
| 3   | `brew upgrade` treats 3.6.4 → 3.5.10 as an upgrade (version_scheme 1); on Intel that is a source build. Dotfiles never run a blanket `brew upgrade` (only per-package in brew-sync-frozen L187), so this bites only on a manual `brew upgrade`            | breaking      | live host                                              |
| 4   | Plan step `brew uninstall --ignore-dependencies openssl@3` skips Homebrew's stale-receipt pruning and the dependents check, and on the work Mac it breaks `az`. Use a plain `brew uninstall openssl@3` or `brew autoremove` instead                       | breaking      | dotfiles openspec change tasks, agentic-task-3x6d.20   |
| 5   | Task fact "eza's receipt lists openssl@3" is false on Intel; eza's **SBOM** lists it, which no dependency logic reads. Work Mac unverified                                                                                                                | nothing to do | —                                                      |
| 6   | Work Mac: python@3.14 3.14.7 must go to 3.14.11 (openssl@4) before openssl@3 is removed; skipping that order breaks `az`; azure-cli 2.94.0 survives the patch upgrade                                                                                     | breaking      | live host (work)                                       |
| 7   | python@3.14 ≥3.14.8_2 is an altinstall: no `bin/python3`/`pip3` links. This affects bare `python3` on PATH, not `az`, and only if python@3.14 provides it today (unverified)                                                                              | breaking      | live host (work)                                       |
| 8   | No Mach-O outside the Cellar links openssl@3 on Intel                                                                                                                                                                                                     | nothing to do | —                                                      |

## 1. wget 1.25.0 → 1.25.0_2 (Formula/w/wget.rb)

Installed on both hosts: 1.25.0 (revision 0), bottle rebuild 1 from https://github.com/Homebrew/homebrew-core/commit/2f3fd9bae3 (2026-02-12). Intel keg: `--without-libpsl`, links `/usr/local/opt/openssl@3/lib/libssl.3.dylib` and `libcrypto.3.dylib` (`otool -L /usr/local/Cellar/wget/1.25.0/bin/wget`); receipt lists openssl@3 3.6.1.

Commits after the installed bottle, in order:

| Commit                                                      | PR                                                    | Change                                                                                                                                                                                               |
| ----------------------------------------------------------- | ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| https://github.com/Homebrew/homebrew-core/commit/f293025ec4 | https://github.com/Homebrew/homebrew-core/pull/270164 | drop `no_autobump!`                                                                                                                                                                                  |
| https://github.com/Homebrew/homebrew-core/commit/f2c91da3c4 | https://github.com/Homebrew/homebrew-core/pull/273379 | `compatibility_version 1` (dependents need not upgrade when wget does; https://github.com/Homebrew/brew/blob/620889dbac43742a96a82d30255b698796a75348/Library/Homebrew/formula.rb#L4529-L4547)       |
| https://github.com/Homebrew/homebrew-core/commit/192de5c9ee | https://github.com/Homebrew/homebrew-core/pull/289155 | `formula_opt_prefix("openssl@3")` path helper; no behavior change                                                                                                                                    |
| https://github.com/Homebrew/homebrew-core/commit/c08b99979f | https://github.com/Homebrew/homebrew-core/pull/289396 | **`depends_on "libpsl"`, `--with-libpsl`** (was `--without-libpsl`); test asserts `+psl` in `wget --version`. Reason in commit: Public Suffix List blocks "supercookies" for `.co.uk`-style suffixes |
| https://github.com/Homebrew/homebrew-core/commit/ed26f1ea81 | https://github.com/Homebrew/homebrew-core/pull/289396 | bottle rebuild 2 (still had `sonoma` x86_64)                                                                                                                                                         |
| https://github.com/Homebrew/homebrew-core/commit/da110a4e50 | https://github.com/Homebrew/homebrew-core/pull/303704 | add `ftp.gnu.org` mirror                                                                                                                                                                             |
| https://github.com/Homebrew/homebrew-core/commit/02893842bf | https://github.com/Homebrew/homebrew-core/pull/304228 | add `arm64_golden_gate` bottle (golden_gate = macOS 27: https://github.com/Homebrew/brew/blob/620889dbac43742a96a82d30255b698796a75348/Library/Homebrew/macos_version.rb#L22)                        |
| https://github.com/Homebrew/homebrew-core/commit/3996d1fbef | https://github.com/Homebrew/homebrew-core/pull/307084 | fix GNU mirror URL                                                                                                                                                                                   |
| https://github.com/Homebrew/homebrew-core/commit/5f599741ef | https://github.com/Homebrew/homebrew-core/pull/312587 | `allow_network_access! :test`; `--prefix` → `*std_configure_args`                                                                                                                                    |
| https://github.com/Homebrew/homebrew-core/commit/1b76dbce58 | https://github.com/Homebrew/homebrew-core/pull/312755 | **`revision 2`** (0 → 2; 1.25.0_1 never existed), **`depends_on "openssl@4"`**, `--with-libssl-prefix` → openssl@4, backport patch gnuwget/wget@aaec8d52                                             |
| https://github.com/Homebrew/homebrew-core/commit/95f2696598 | https://github.com/Homebrew/homebrew-core/pull/312755 | 1.25.0_2 bottles: arm64_golden_gate, arm64_tahoe, arm64_sequoia, arm64_linux, x86_64_linux. **No `sonoma` (macOS x86_64) bottle**                                                                    |
| https://github.com/Homebrew/homebrew-core/commit/0acf13e92f | https://github.com/Homebrew/homebrew-core/pull/326400 | `dep("openssl").opt_prefix` DSL; no behavior change                                                                                                                                                  |
| https://github.com/Homebrew/homebrew-core/commit/67d0cf75da | https://github.com/Homebrew/homebrew-core/pull/328327 | `manifest_sha256` in bottle block                                                                                                                                                                    |

Current formula: https://github.com/Homebrew/homebrew-core/blob/main/Formula/w/wget.rb

- Patch: https://gitlab.com/gnuwget/wget/-/commit/aaec8d52a06c46eeab570b8ef3e10760ebc66b7a ("Fix build for OpenSSL 4.0.0", 2026-06-17, unreleased upstream; latest wget release is still 1.25.0 per https://ftp.gnu.org/gnu/wget/). One hunk: `SSLv3_client_method()` only when `OPENSSL_VERSION_NUMBER < 0x40000000L`. With `meth == NULL`, `--secure-protocol=SSLv3` exits with "Your OpenSSL version does not support option" (https://gitlab.com/gnuwget/wget/-/blob/v1.25.0/src/openssl.c). Homebrew already builds openssl@3 with `no-ssl3-method`, so this is unchanged behavior. Nothing to do.
- libpsl: new runtime dependency, not installed on Intel; libpsl 0.23.3 has a `sonoma` bottle → pours; no runtime deps, build dep pkgconf only (`brew info --json=v2 libpsl`). Adopt: automatic cookie hardening, nothing to configure. `~/.wgetrc` absent; `/usr/local/etc/wgetrc` identical to the bottle default.
- Intel build from source: build dep pkgconf 3.0.11 (installed); libidn2 2.3.8, libunistring 1.5, gettext 1.0, openssl@4 4.1.1 are current (`brew outdated` does not list them). The patch is fetched from gitlab.com at build time.
- Work Mac (macOS 27.2.1): pours `arm64_golden_gate`.
- **Dotfiles:** `.chezmoitemplates/brew-versions` L57 `"wget|1.25.0"` → `"wget|1.25.0_2"`. `_N` rows have a precedent (`cocoapods|1.17.0_1`), and `brew_sync_installed_version` reads `brew list --versions`, which prints the suffix (`dot_local/bin/executable_brew-sync-frozen.tmpl` L88-97). `brew outdated --verbose` on Intel: `wget (1.25.0) < 1.25.0_2 [pinned at 1.25.0]`.

## 2. openssl@3 → 3.5 LTS (Homebrew/homebrew-core#316109) and follow-ups

| Commit                                                      | PR                                                    | Change                                                                                                                                                                                       |
| ----------------------------------------------------------- | ----------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| https://github.com/Homebrew/homebrew-core/commit/559e31c897 | https://github.com/Homebrew/homebrew-core/pull/283570 | caveat: 3.6 supported until 2026-11-01, openssl@3 will move to 3.5 LTS                                                                                                                       |
| https://github.com/Homebrew/homebrew-core/commit/9a12b94a88 | https://github.com/Homebrew/homebrew-core/pull/313581 | `Aliases/openssl` → openssl@4                                                                                                                                                                |
| https://github.com/Homebrew/homebrew-core/commit/f2e47cf774 | https://github.com/Homebrew/homebrew-core/pull/313581 | openssl@3 `keg_only :versioned_formula`, `revision 1` (3.6.4_1), `link_overwrite` removed                                                                                                    |
| https://github.com/Homebrew/homebrew-core/commit/29441026de | https://github.com/Homebrew/homebrew-core/pull/313581 | 3.6.4_1 bottles: no `sonoma`                                                                                                                                                                 |
| https://github.com/Homebrew/homebrew-core/commit/3fa4e5e0cf | https://github.com/Homebrew/homebrew-core/pull/314291 | 3.6.5                                                                                                                                                                                        |
| https://github.com/Homebrew/homebrew-core/commit/4b9d2523fe | https://github.com/Homebrew/homebrew-core/pull/316109 | `Aliases/openssl@3.5` → openssl@3                                                                                                                                                            |
| https://github.com/Homebrew/homebrew-core/commit/59771ced54 | https://github.com/Homebrew/homebrew-core/pull/316109 | **new formula openssl@3.6 3.6.5**; `Aliases/openssl@3.6` deleted; `deprecate! date: "2026-11-01"`, `disable! date: "2027-11-01"`                                                             |
| https://github.com/Homebrew/homebrew-core/commit/9a2580cc32 | https://github.com/Homebrew/homebrew-core/pull/316109 | **openssl@3 3.5.9, `version_scheme 1`**, livecheck pinned to 3.5.x, `deprecate! date: "2030-04-08"`, `disable! date: "2031-04-08"` (both `:unmaintained`), caveat removed. Merged 2026-10-13 |
| https://github.com/Homebrew/homebrew-core/commit/b244f23357 | https://github.com/Homebrew/homebrew-core/pull/329086 | openssl@3 3.5.10 (2026-12-02)                                                                                                                                                                |

- PR discussion (https://github.com/Homebrew/homebrew-core/pull/316109): iMichka asked for keeping only openssl@3.5 instead of a downgrade; cho-m: deprecating `openssl@3` would leave Brewfiles/CI/docs on an insecure version, so `openssl@3` stays on a supported series; accepted.
- Current files: https://github.com/Homebrew/homebrew-core/blob/main/Formula/o/openssl@3.rb, https://github.com/Homebrew/homebrew-core/blob/main/Formula/o/openssl@3.6.rb. Neither has a macOS x86_64 bottle.
- Installed kegs: `brew outdated --verbose` on Intel shows `openssl@3 (3.6.4) < 3.5.10`. `Formula#outdated_kegs` treats a keg as outdated when the formula's `version_scheme` is higher than the keg's (https://github.com/Homebrew/brew/blob/620889dbac43742a96a82d30255b698796a75348/Library/Homebrew/formula.rb#L2115-L2150); the 3.6.4 receipt has `version_scheme 0`. A blanket `brew upgrade` therefore replaces 3.6.4 with 3.5.10 (Intel: source build). Nothing migrates kegs to openssl@3.6.
- Intel keg state: receipt `installed_on_request: false`, `poured_from_bottle: false`, `aliases: ["openssl", "openssl@3.6"]`; not linked (keg-only); `/usr/local/opt/openssl@3` and `/usr/local/opt/openssl@3.6` → `Cellar/openssl@3/3.6.4`; `/usr/local/opt/openssl` → `Cellar/openssl@4/4.1.1`; `/usr/local/lib/pkgconfig/{openssl,libssl,libcrypto}.pc` → openssl@4.
- Upstream EOL: roadmap table row "3.6 Non-LTS 01 Oct 2025 01 Nov 2026" (https://openssl-library.org/roadmap/index.html). Release strategy no longer lists 3.6; it states non-LTS releases after 3.5 get 13 months, 3.5 LTS until 2030-04-08, 4.1 until 2027-11-23, 4.0 until 2027-05-14 (https://openssl-library.org/policies/releasestrat/index.html). 3.0 EOL post: https://openssl-library.org/post/2026-09-16-eol30/.
- Exposure: 3.6.5 (2026-09-29) was the last 3.6 release; most severe fix High, 13 CVEs (https://github.com/openssl/openssl/releases/tag/openssl-3.6.5). The 2026-12-01 batch (13 CVEs, most severe Low, e.g. CVE-2026-35190 TLS 1.3 key-share OOB read) shipped only in 4.1.1 / 4.0.4 / 3.5.10 (https://github.com/openssl/openssl/blob/openssl-3.5.10/NEWS.md). Installed 3.6.4 has neither. Users: wget (both hosts), python@3.14 3.14.7 `_ssl` (work Mac).
- openssl@4 4.1.1: supported to 2027-11-23. `/usr/local/etc/openssl@4/openssl.cnf` differs from `.dist` by one `crl_dir` line in the demo CA section. Nothing to do.

## 3. Homebrew behavior around removing openssl@3 (brew source 620889d)

**eza on Intel**

- `/usr/local/Cellar/eza/0.23.5/INSTALL_RECEIPT.json` `runtime_dependencies`: ca-certificates 2026-07-16, libssh2 1.11.1_4, llhttp 9.4.3, libgit2 1.9.6. **No openssl@3.** A Cellar-wide grep of receipts matches only wget and openssl@3 itself.
- Receipt mtime is 2026-12-04 13:28; `bin/eza` and `sbom.spdx.json` are 2026-08-12. The receipt was rewritten after install. Consistent with `prune_stale_dependencies` dropping a stale openssl@3 entry (inference; no log).
- `/usr/local/Cellar/eza/0.23.5/sbom.spdx.json` (bottle build 2026-08-12, brew 6.0.17) lists openssl@3 3.6.3 and libssh2 1.11.1_1. The SBOM is read only by `brew vulns`, for the formula's own source archive (https://github.com/Homebrew/brew/blob/620889dbac43742a96a82d30255b698796a75348/Library/Homebrew/vulns/scanner.rb#L31-L36). Missing, doctor, autoremove and uninstall don't read it. This is the likely origin of the "eza lists openssl@3" fact.
- `bin/eza` links only `libgit2` and system libs. Installed libgit2 1.9.7_3 and libssh2 1.11.1_7 link openssl@4. The current tree is eza → libgit2 → {libssh2 → openssl@4, llhttp, openssl@4} (`brew deps --tree eza`).
- Work Mac: unverified. Run `jq -r '.runtime_dependencies[].full_name' $(brew --cellar)/eza/*/INSTALL_RECEIPT.json`.

**What each command does**

- `brew missing`, and `brew doctor` through `check_missing_deps` (https://github.com/Homebrew/brew/blob/620889dbac43742a96a82d30255b698796a75348/Library/Homebrew/diagnostic.rb#L1254-L1273): use `Formula#missing_dependencies` (https://github.com/Homebrew/brew/blob/620889dbac43742a96a82d30255b698796a75348/Library/Homebrew/formula.rb#L3212-L3233). It trusts the opt-linked keg's receipt list. A dep counts as installed if `Cellar/<name>` or `opt/<name>` is a directory. Today on Intel: `brew missing` exit 0.
- `brew uninstall openssl@3` with no flags, `handle_unsatisfied_dependents` (https://github.com/Homebrew/brew/blob/620889dbac43742a96a82d30255b698796a75348/Library/Homebrew/uninstall.rb#L164-L178), runs in this order:
    1. `InstalledDependents.prune_stale_dependencies` (https://github.com/Homebrew/brew/blob/620889dbac43742a96a82d30255b698796a75348/Library/Homebrew/installed_dependents.rb#L261-L318) rewrites other kegs' receipts. It drops a dep only when all of these hold:
        - the dependent keg is current (`keg.version == pkg_version`, L290);
        - no formula in its current tree declares the dep;
        - linkage shows no link to it;
        - no file in the keg references the dep's Cellar or opt paths.
    2. The dependents check: `find_some_installed_dependents` (L30) reads receipts. If anything still needs openssl@3, uninstall refuses and prints `commands_to_drop_dependencies` (L212-L258), e.g. `brew unpin wget` and `brew upgrade wget` while wget is still 1.25.0.
    3. Then `Cleanup.autoremove` (https://github.com/Homebrew/brew/blob/620889dbac43742a96a82d30255b698796a75348/Library/Homebrew/cmd/uninstall.rb#L165-L172; this host sets no `HOMEBREW_NO_AUTOREMOVE`).
- `--ignore-dependencies`: `return if ignore_dependencies` at https://github.com/Homebrew/brew/blob/620889dbac43742a96a82d30255b698796a75348/Library/Homebrew/uninstall.rb#L166 skips both the pruning and the dependents check.
    - The autoremove that follows also prunes, but only names whose `opt/<name>` is still a directory. A stale receipt entry therefore stays forever.
    - `brew missing` and `brew doctor` then report `<formula>: openssl@3` and suggest `brew install openssl@3`, which installs 3.5.10 (a source build on Intel).
    - On the work Mac the flag also removes the library under python 3.14.7's `_ssl`.
- `brew upgrade` / `reinstall` of eza: the installer resolves deps from the current formula, so openssl@3 is never pulled in. Reinstall rewrites the receipt and the SBOM.
    - eza is pinned, and `brew reinstall` refuses pinned formulae (https://github.com/Homebrew/brew/blob/620889dbac43742a96a82d30255b698796a75348/Library/Homebrew/cmd/reinstall.rb#L177-L178).
    - The premise that "reinstall builds from source on Intel" is wrong. eza 0.23.5 has a `sonoma` bottle (`brew info`: bottle true), and the receipt shows it was poured, built on macOS 14.8. A reinstall would pour.
    - A reinstall is not needed on Intel.
- Autoremove (https://github.com/Homebrew/brew/blob/620889dbac43742a96a82d30255b698796a75348/Library/Homebrew/cleanup.rb#L1022-L1066, https://github.com/Homebrew/brew/blob/620889dbac43742a96a82d30255b698796a75348/Library/Homebrew/utils/autoremove.rb#L17-L62):
    - It first runs `prune_stale_dependencies`, then removes `installed_on_request: false` formulae with no dependents in any receipt.
    - It keeps every formula in a cask's `depends_on formula:` chain, read through the receipts (L27-L39). On the work Mac that chain is azure-cli → python@3.14 3.14.7 → openssl@3, so openssl@3 stays protected until python@3.14 is upgraded.
    - It runs on `brew autoremove`, on `brew cleanup` (default; https://github.com/Homebrew/brew/blob/620889dbac43742a96a82d30255b698796a75348/Library/Homebrew/cleanup.rb#L462-L466), after every `brew uninstall`, and in the periodic cleanup that `brew install`/`upgrade` trigger every 30 days (https://github.com/Homebrew/brew/blob/620889dbac43742a96a82d30255b698796a75348/Library/Homebrew/install.rb#L351).
    - `brew upgrade wget` by itself only cleans wget.
- Alias link (source reading, not tested): `Keg#uninstall` → `remove_old_aliases` (https://github.com/Homebrew/brew/blob/620889dbac43742a96a82d30255b698796a75348/Library/Homebrew/keg.rb#L304-L331, L340-L365).
    - Its first loop skips versioned aliases (`/.+@./`), and its glob is `opt/openssl@3@*`. So `/usr/local/opt/openssl@3.6`, which comes from the keg's tab aliases, is likely left dangling.
    - `opt` is in `Keg.prefix_subdirectories` (https://github.com/Homebrew/brew/blob/620889dbac43742a96a82d30255b698796a75348/Library/Homebrew/keg.rb#L160-L171), so `brew doctor` reports the broken symlink (https://github.com/Homebrew/brew/blob/620889dbac43742a96a82d30255b698796a75348/Library/Homebrew/diagnostic.rb#L539-L565) until `brew cleanup --prune-prefix` or `brew cleanup` removes it.
    - `/usr/local/opt/openssl` (→ openssl@4) is safe: `remove_alias_symlink` deletes only links that resolve to the removed keg (https://github.com/Homebrew/brew/blob/620889dbac43742a96a82d30255b698796a75348/Library/Homebrew/keg.rb#L909-L917).
- Config: uninstall keeps `pkgetc` and only warns (https://github.com/Homebrew/brew/blob/620889dbac43742a96a82d30255b698796a75348/Library/Homebrew/uninstall.rb#L99-L108).
    - `/usr/local/etc/openssl@3`: `openssl.cnf` and `ct_log_list.cnf` are identical to their `.dist` files.
    - `certs/` and `private/` hold only `.keepme`, and `cert.pem` is a symlink to ca-certificates.
    - It is safe to `rm -rf` after uninstall.

**Cleaner sequence**

- Intel:
    1. Bump the brew-versions row, then run `brew-sync-frozen`. It unpins, upgrades (source build, libpsl pour) and re-pins.
    2. `brew uninstall --dry-run openssl@3` and `brew autoremove --dry-run` (not run here: read-only constraint).
    3. `brew uninstall openssl@3` with no flags, or just `brew autoremove`.
    4. `brew cleanup --prune-prefix` and `rm -rf /usr/local/etc/openssl@3`.
    5. Verify: `brew missing`, `brew doctor`, and `otool -L $(brew --prefix)/bin/wget` shows openssl@4. `wget --version` shows `+psl`.
- Work Mac:
    1. Run the eza receipt check.
    2. `brew upgrade python@3.14` (pours arm64_golden_gate 3.14.11). It is probably not pinned, since brew-versions has no python@3.14 row (inference). Check with `brew list --pinned | grep python`.
    3. Wget sync.
    4. Then the same plain uninstall or autoremove. If anything still links openssl@3, uninstall refuses and names it.

## 4. python@3.14 and azure-cli (work Mac)

**Move to openssl@4**

- https://github.com/Homebrew/homebrew-core/commit/cde65f237c (https://github.com/Homebrew/homebrew-core/pull/315473, merged 2026-10-05) adds 5 CPython backports for OpenSSL 4. They resolve python/cpython PRs 146217, 148601, 149102, 149366 and 149356; refs https://github.com/python/cpython/issues/148600 and https://github.com/python/cpython/pull/149783. It also adds `--with-openssl=` from the dep name.
- https://github.com/Homebrew/homebrew-core/commit/632487584e (https://github.com/Homebrew/homebrew-core/pull/316286 "OpenSSL 4 staging branch", merged 2026-10-09) does `revision 1` and `depends_on "openssl@3"` → `"openssl@4"`. The first openssl@4 build is **3.14.8_1**.
- HEAD 3.14.11 still carries the 5 backports and `depends_on "openssl@4"` (https://github.com/Homebrew/homebrew-core/blob/main/Formula/p/python@3.14.rb).

**Other formula changes from 3.14.7 to 3.14.11**

- https://github.com/Homebrew/homebrew-core/commit/87549f775c (https://github.com/Homebrew/homebrew-core/pull/314617): 3.14.8; sitecustomize no longer moves `/Library/Python/3.14/site-packages` to the end of sys.path.
- https://github.com/Homebrew/homebrew-core/commit/38dac55c90 (https://github.com/Homebrew/homebrew-core/pull/314816): pip's vendored certifi `cacert.pem` → brewed ca-certificates.
- https://github.com/Homebrew/homebrew-core/commit/b6be7e7740 (https://github.com/Homebrew/homebrew-core/pull/313716): revision 2, "python3 alias".
    - `python3` now aliases python@3.15, and python@3.14 becomes an altinstall (`altinstall? = name != Formula["python3"].name`).
    - `bin/python3`, `pip3`, `python3-config`, `libpython3.so` and the `Python.framework` Current/Headers links are no longer installed. The `python3` link is only in `opt/python@3.14/libexec/bin`.
    - **If python@3.14 currently provides `/opt/homebrew/bin/python3` on the work Mac (unverified), the upgrade removes it.** `python3` then resolves to `/usr/bin/python3` unless python@3.15 is installed.
    - No `python3`/`pip3` use was found in dotfiles, DATF, monolab or agentic-task.
    - `az` is unaffected: altinstall builds still install `opt/python@3.14/libexec/bin/python` (HEAD formula L322-338, `"python" => "python3.14"`), which is the launcher's first candidate.
- https://github.com/Homebrew/homebrew-core/commit/767a0664b5 (https://github.com/Homebrew/homebrew-core/pull/320044): `--with-tail-call-interp`; https://github.com/Homebrew/homebrew-core/commit/1e79d124cd skips it on old Clang.
- https://github.com/Homebrew/homebrew-core/commit/2dbc22e406 (https://github.com/Homebrew/homebrew-core/pull/321317): 3.14.10.
- https://github.com/Homebrew/homebrew-core/commit/02369b4c7e (https://github.com/Homebrew/homebrew-core/pull/330601): 3.14.11, merged 2026-12-08 20:06 UTC.
    - Bottles landed at 19:52 UTC, after this host's API JSON (18:42 UTC). Local `brew info` may still show 3.14.10.

**CPython changelog (https://docs.python.org/3.14/whatsnew/changelog.html)**

- 3.14.8 (https://docs.python.org/3.14/whatsnew/changelog.html#python-3-14-8-final), security:
    - CVE 2026-19445 (`ssl` sni_callback context crash);
    - CVE 2026-15806 (HTTPPasswordMgr credentials scoped to the scheme);
    - `wrap_bio()` now raises ValueError with `check_hostname` and no `server_hostname`;
    - asyncio `start_tls`/`create_connection` now validate `server_hostname`;
    - tarfile filter dir escape (gh-155999);
    - zipfile bz2/LZMA/zstd decompression bound;
    - libexpat 2.8.5;
    - installers on OpenSSL 3.5.9.
- 3.14.9 (https://docs.python.org/3.14/whatsnew/changelog.html#python-3-14-9-final):
    - tempfile.TemporaryDirectory cleanup race (CVE 2026-12345);
    - tarfile link fallback filter;
    - libexpat 2.9.0;
    - ensurepip pip 26.2.2.
- 3.14.10 (https://docs.python.org/3.14/whatsnew/changelog.html#python-3-14-10-final):
    - **`ssl` now rejects chains containing compromised eMudhra intermediate keys** (CVE 2026-115557; built-in SPKI denylist);
    - `tarfile.tar_filter` link-to-destination (CVE 2026-114583);
    - cookiejar negative Version.
- 3.14.11 (https://docs.python.org/3.14/whatsnew/changelog.html#python-3-14-11-final):
    - **CVE 2026-119170: hashlib `-fips` property regression, "only affects Python 3.14.10"**;
    - http.cookies `CookieError` on `;` (CVE 2026-16052);
    - `getaddrinfo` rejects NUL (CVE 2026-116566);
    - imaplib STARTTLS buffered plaintext (CVE 2026-115559);
    - asyncio TLS unbounded memory (gh-160499);
    - cookiejar cross-host delete (CVE 2026-124249);
    - gzip/tarfile/zipfile CLI drop `sys.path[0]` (CVE 2026-115791);
    - Proxy*AuthHandler no credentials on a direct 407;
    - libexpat 2.11.0;
    - installers on OpenSSL 3.5.10.
- Behavior changes, none touching az's normal paths: `ProxyDigestAuthHandler` raises 407 instead of 401; `zipfile` `BadZipFile` when the compression method differs between headers.
- → Target **3.14.11**, not 3.14.10.

**azure-cli**

- Since 2026-10-06 it is a cask: https://github.com/Homebrew/homebrew-core/commit/6ba16894ba "azure-cli: migrate to homebrew-cask", and https://github.com/Homebrew/homebrew-cask/commit/5965ba9d2e "2.91.0 (new cask)".
- Cask (https://github.com/Homebrew/homebrew-cask/blob/main/Casks/a/azure-cli.rb): `depends_on formula: "python@3.14"`. It installs the upstream tarball `azure-cli-<v>-macos-<arch>.tar.gz` and links `bin/az`. The latest version is 2.94.1 (https://github.com/Homebrew/homebrew-cask/commit/405a6d0fee); the pin is 2.94.0.
- **No venv on the host.**
    - The launcher (https://github.com/Azure/azure-cli/blob/azure-cli-2.94.0/scripts/release/standalone/templates/az_launcher.sh.in) runs `exec "$BREW_PREFIX/opt/python@3.14/libexec/bin/python" -sm azure.cli` with `PYTHONPATH=<Caskroom>/libexec/lib/python3.14/site-packages`.
    - Upstream builds the tarball against Homebrew python@3.14 (https://github.com/Azure/azure-cli/blob/azure-cli-2.94.0/scripts/release/standalone/build_binary_tar_gz.py).
- Tarball check: I downloaded `azure-cli-2.94.0-macos-arm64.tar.gz` (sha256 `c11cd80b…` matches cask commit https://github.com/Homebrew/homebrew-cask/commit/eb4d2ec607) and did not run it.
    - Its 12 extension modules are all `cpython-314` or `abi3`.
    - `otool -L` shows only system libs plus bundled `@rpath` libs (cryptography `_rust.abi3.so`, msalruntime). None links Homebrew openssl.
- → A python@3.14 patch upgrade under the pinned 2.94.0 does not break az: the opt path follows the upgrade, and the ABI is the same.
- → The only openssl@3 link in the az chain is python 3.14.7's own `_ssl`/`_hashlib`. Removing openssl@3 before upgrading python@3.14 breaks `import ssl`, and so breaks az.

## 5. Scan of this Intel Mac for openssl@3 references outside the Cellar

**Method**

- `rg -uuu -a -l -F 'openssl@3'` (binary-inclusive). Any Mach-O load command or rpath naming `opt/openssl@3*` or `Cellar/openssl@3` contains the string, so this is a superset of `otool -L`.
- Positive control: it matches the wget binary.
- Paths:
    - `~/.local` (includes `share/mise`, `share/uv`, `share/chezmoi`), `~/.cache`, `~/.cargo`, `~/.bun`, `~/.nvm`, `/usr/local/lib`;
    - `~/Library/Application Support` (max-depth 4);
    - the 5 non-symlink files in `/usr/local/bin`: `pstorm`, `idea`, `webstorm`, `tailscale` are scripts; `RemoteUpdateManager` is a universal Mach-O;
    - `~/.gitconfig`, `~/.config`, `~/.curlrc`, `~/.zshrc`, `~/.zprofile`, `~/.zshenv`, bash rc files, `~/.wgetrc`, `~/.npmrc`, `~/.gemrc`, `~/.tool-versions`, `~/.mise.toml`;
    - the dotfiles worktree, `~/.local/share/chezmoi`, DATF, monolab, knowledge and agentic-task.
- `~/.rbenv` and `~/.pyenv` do not exist.
- Second pass: `libssl.3.dylib|libcrypto.3.dylib` and `/usr/local/opt/openssl/` over the same trees plus the Cellar.

**Hits** (all exit 0):

- Mach-O outside the Cellar: **none**.
- Agent transcripts (text): `~/.local/share/opencode/opencode.db`, and about 80 files under `~/.config/superpowers/{opencode-transcripts,conversation-archive,conversation-index}`.
- dotfiles: `tests/brew-freeze.test.ts` L298 and L303, a fixture `"formula|openssl@3|3.6.4|openssl@3"` asserting that dependencies are not frozen. It stays valid; nothing to do. Also `openspec/changes/archive/**` (frozen) and the same files in `~/.local/share/chezmoi`.
- `~/.cache/mole/analyzer/{ac308ae25febd9b7,815157d1b4cdf497}.cache`: mole's disk-analyzer cache listing Adobe Acrobat's bundled `OpenSSLLibs/libssl.3.dylib`. Not Homebrew.
- Cellar, for context: `mise` 2026.10.17 binary and `mise.1` contain `openssl@3` only as help or build-hint text (`otool -L` shows system libs only). Also eza's `sbom.spdx.json` (§3), and the wget and openssl@3 kegs.
- Not found: pkg-config `.pc` (`/usr/local/lib/pkgconfig` ssl entries → openssl@4), mise or rbenv build configs, gitconfig, curlrc, wgetrc, App Support, `/usr/local/bin`, `/usr/local/lib`, DATF, monolab, knowledge, agentic-task.
- Work Mac not scanned.

## Candidates (not used today)

- wget PSL cookie checks: on by default from 1.25.0_2.
- `brew vulns` (Homebrew 7; OSV.dev scan of installed formulae, `--severity`, `--json`, `--brewfile`): https://github.com/Homebrew/brew/blob/620889dbac43742a96a82d30255b698796a75348/Library/Homebrew/cmd/vulns.rb. Could feed the brew-update review (dotfiles brew-sync / DATF).
- `brew uninstall --dry-run` previews the dependents check and the autoremove (https://github.com/Homebrew/brew/blob/620889dbac43742a96a82d30255b698796a75348/Library/Homebrew/cmd/uninstall.rb#L146-L152). `HOMEBREW_NO_AUTOREMOVE` opts out of autoremove on uninstall and cleanup.
- openssl@3.6 formula: only for code that needs the 3.6 API. Not us.
- openssl@3 is now 3.5 LTS (to 2030-04-08) if anything needs OpenSSL 3 again.
- python@3.14 tail-call interpreter build (performance; informational).

## Open uncertainties

- Work Mac: is openssl@3 still in eza's receipt? Does python@3.14 own `/opt/homebrew/bin/python3`? Is python@3.15 installed? Do other receipts list openssl@3? Is python@3.14 pinned by hand (`brew list --pinned | grep python`)?
- CPython CVE IDs are quoted as printed upstream.
- The dangling `opt/openssl@3.6` after uninstall comes from reading the source. Not exercised.
- The eza receipt rewrite on 2026-12-04 is attributed to `prune_stale_dependencies` by inference (mtime only).
