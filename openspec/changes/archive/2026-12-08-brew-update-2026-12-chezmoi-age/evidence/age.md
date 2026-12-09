# age v1.3.2 → v1.4.0: changelog dossier

## Verdict

Upgrading the age formula does change what chezmoi does on these hosts. chezmoi runs the `age` binary, not its built-in age library:
- `chezmoi dump-config` reports `useBuiltin: false` and `command: "age"`.
- `chezmoi doctor` finds `/usr/local/bin/age` at 1.3.2.
- chezmoi's `useBuiltinAgeAutoFunc` (`config.go:3126`, v2.72.1) only switches to the built-in library when `age` is not on PATH.
- `ageencryption.go` sets `cmd.Stderr = os.Stderr` when it calls the binary.

Since v1.4.0, age prints `age: warning: the encrypted file could be decrypted by a future quantum computer, see https://age-encryption.org/pq-warning` after every successful decrypt of a file encrypted to a legacy (non-post-quantum) key, and on every encrypt to one. All 5 encrypted files in the repo are X25519-only (`age-inspect`: "does NOT use post-quantum encryption"). So `chezmoi apply`, `diff`, `status`, `cat`, `edit` and `re-add` will print that warning.

- The warning does not change the exit code or the decrypted output, which goes to stdout or `--output`.
- I worked this out from the source of both projects. I did not run age 1.4.0, because the task was read-only.

The file format has not changed. 1.3.2 and 1.4.0 read each other's files in both directions, so the two hosts can upgrade in either order.

## Formula facts

| Item | Value |
|---|---|
| Current formula version | 1.4.0 (`brew info --json=v2 age`). No newer tag or release exists; v1.4.0 is "Latest", 2026-12-01. |
| Installed (Intel) | 1.3.2, **pinned**, outdated. Built from source on 2026-09-12 on macOS 15.7 (`built_as_bottle: false`). `tap_git_head` is null, so the exact formula commit can't be pinned. The linked binaries are only `age`, `age-inspect`, `age-keygen` and `age-plugin-batchpass`, which shows the install predates 8dfb59adcb. |
| Installed (work Mac) | 1.3.2, per the bd snapshot `agentic-task-3x6d.18`. |
| Runtime dependencies | none |
| Build dependencies | `go` only, unchanged in the range. age's `go.mod` says `go 1.25.0` / `toolchain go1.27.0` at both tags. Brew's go 1.27.4 is installed on Intel. Minimum macOS is unchanged. |
| Formula changes after the Intel install | [4bda20782a](https://github.com/Homebrew/homebrew-core/commit/4bda20782a) adds `compatibility_version 1` (2026-10-30). [8dfb59adcb](https://github.com/Homebrew/homebrew-core/commit/8dfb59adcb) (2026-11-26) also builds `extra/`, so the upgrade adds **`age-plugin-pq`, `age-plugin-tag`, `age-plugin-tagpq`** and installs all man pages. [9cc355f316](https://github.com/Homebrew/homebrew-core/commit/9cc355f316) is the 1.4.0 bump and [224e26e4a1](https://github.com/Homebrew/homebrew-core/commit/224e26e4a1) its bottle. The fetch phase plus `deny_network_access!` came in [e63a08bd72](https://github.com/Homebrew/homebrew-core/commit/e63a08bd72) (2026-09-05). |
| Bottle for x86_64 macOS 15 | **None.** The 1.4.0 bottle block has only `arm64_golden_gate`, `arm64_tahoe`, `arm64_sequoia`, `arm64_linux` and `x86_64_linux`. The 1.3.2 blocks ([c2603bb4e9](https://github.com/Homebrew/homebrew-core/commit/c2603bb4e9), [f87e2cdcaa](https://github.com/Homebrew/homebrew-core/commit/f87e2cdcaa)) had no x86_64 macOS tag either. The `sonoma` entry on the minus side of the 1.3.2→1.4.0 diff is 1.3.1's block, carried over by the version-bump commit. So Intel builds from source: a small Go build of about 8 binaries, with go already present. |
| Bottle for arm64 | Only sequoia, tahoe and golden_gate. **`arm64_sonoma` was dropped** between c2603bb4e9 and f87e2cdcaa. The work Mac's macOS version is unknown, so whether it pours a bottle or builds from source is unknown. |

## Per-release table

There is no CHANGELOG file at the v1.4.0 tag root; release notes are the only changelog.

| Version | Date | Items read | Findings |
|---|---|---|---|
| v1.4.0 | 2026-12-01 | [Release notes](https://github.com/FiloSottile/age/releases/tag/v1.4.0); [compare v1.3.2...v1.4.0](https://github.com/FiloSottile/age/compare/v1.3.2...v1.4.0) (20 commits, 48 files); diffs of `cmd/age/pqc.go`, `age.go`, `parse.go`, `tui.go`, `cmd/age-keygen/keygen.go`, `x25519.go`, `term.go`, README and man pages; [pq-warning page](https://age-encryption.org/pq-warning); FiloSottile/age#777 and FiloSottile/age#782 | F1–F6, F10 |
| formula 8dfb59adcb | 2026-11-26 | formula diff | F7 |
| formula 4bda20782a / e63a08bd72 | 2026-10-30 / 2026-09-05 | formula diff | nothing to do (Homebrew metadata and sandboxing) |
| formula 224e26e4a1 | 2026-12-03 | bottle block | F8 |

## Findings

**F1 · breaking (now): post-quantum warning on stderr through chezmoi**
- **What:** age warns after a successful decrypt (`pqcWarnHeader`) and after an encrypt (`pqcWarnRecipients`). It errors only when `AGE_PQC_REQUIRED` is set to `YES` or `ALLOW_ONLY_DECRYPT`; the default is `ALLOW_INSECURE`.
- **Affected:**
  - The 5 encrypted files: `encrypted_private_dot_ticker.yaml.age`, `dot_config/zsh/encrypted_private_secrets.zsh.age`, `dot_config/private_gws/encrypted_private_client_secret.json.age`, `dot_config/stonks/encrypted_private_config.json.age`, `dot_config/autonomous/encrypted_private_config.json.tmpl.age`.
  - Config: `.chezmoi.toml.tmpl:6,8-10`.
  - Agents are allowed to run `chezmoi cat`, `diff` and `status` (`dot_claude/modify_settings.json.tmpl:265-270`, `dot_config/opencode/opencode.jsonc:320-345`), so they will see the noise.
- **Not affected:**
  - Shell startup: it sources the plaintext `secrets.zsh`, not age.
  - Repo tests: the decrypting fixture forces `--use-builtin-age=true` (`tests/plugin-configs.test.ts:159`), and the missing-identity tests (`tests/gws-client-secret.test.ts:56-83`) fail before any warning.
  - DATF: `plugins/autonomous/src/select/machine-scope.ts:15` runs `chezmoi data --format json`, which should not decrypt. I inferred that from the code and did not run it.
- **Lands:** the tool itself and dotfiles.
- **Sources:** https://github.com/FiloSottile/age/commit/a5e9c48a6 · https://github.com/twpayne/chezmoi/blob/v2.72.1/internal/chezmoi/ageencryption.go

**F2 · adopt: move to a post-quantum (PQ) identity and re-encrypt the 5 files**
- **What:** `age-keygen` now generates a PQ key by default (`-pq=false` gives the old X25519 kind). Upstream says to create PQ keys and re-encrypt.
- **It works today on 1.3.2:** age 1.3.2 parses `AGE-SECRET-KEY-PQ-1` identities and `age1pq1` recipients natively ([parse.go:61,115](https://github.com/FiloSottile/age/blob/v1.3.2/parse.go#L61)). Migrating before upgrading means the warning never appears.
- **Constraints:**
  - **One cutover.** The library refuses to mix PQ and classic recipients in one file ([age.go:211](https://github.com/FiloSottile/age/blob/v1.3.2/age.go#L211); FiloSottile/age#782 asks to relax this and is still open).
  - **Transition.** `key.txt` can hold the old and new identities together. Put both on both hosts *before* pushing the re-encrypted files; otherwise the host that hasn't been updated fails `apply` and exits non-zero, which is the spec'd no-write behaviour.
  - The recipient is about 1,960 characters (`.chezmoi.toml.tmpl:10`). The encrypting host needs `chezmoi init` to re-render `chezmoi.toml`.
- **How to re-encrypt:**
  - Do not re-add the template file `encrypted_private_config.json.tmpl.age` from its target: `re-add` "will not overwrite templates", and `add` would store the rendered output. Use `set -o pipefail; chezmoi decrypt <src> | chezmoi encrypt --output <src>.new && mv <src>.new <src>`, so a failed decrypt cannot replace the source, the same pattern as the `encrypt()` helper in `tests/plugin-configs.test.ts`.
  - The other 4 files can use the same pipe, or `chezmoi re-add --re-encrypt`. Whether that flag also processes unchanged files is unverified.
  - Keep the armor header: `tests/gws-client-secret.test.ts:35` requires it. chezmoi passes `--armor`; the raw binary needs `-a`.
- **Built-in library gap:** chezmoi ≤ v2.74.2 `builtinRecipients` uses `ParseX25519Recipient`, so built-in *encryption* to an `age1pq1` recipient fails. Built-in *decryption* with a PQ identity works. This only matters on a host without `age` on PATH, for example during the fresh-host bootstrap, which only decrypts. A `recipientsFile` would avoid the gap, because it uses `ParseRecipients`, which handles PQ.
- **Lands:** dotfiles (`.chezmoi.toml.tmpl`, the 5 `.age` files); host config (`~/.config/chezmoi/key.txt` on both hosts, the password-manager copy). Today's key: 1 `AGE-SECRET-KEY-1` line, 0 PQ lines, mode 600.
- **Sources:** https://github.com/FiloSottile/age/releases/tag/v1.4.0 · https://age-encryption.org/pq-warning

**F3 · breaking (docs and spec drift)**
- **What:** the bootstrap command `age-keygen -o ~/.config/chezmoi/key.txt` now produces a PQ key. That contradicts `openspec/specs/chezmoi-encryption/spec.md:25` ("The recipient is an X25519 public key").
- **Where:** `README.md:120`, `docs/manual.html:2569-2571`, `spec.md:39`, `spec.md:53`.
- **Fix:** the spec delta must be MODIFIED with the original scenario names kept.
- **Lands:** dotfiles (spec, README, manual).
- **Source:** https://github.com/FiloSottile/age/commit/8a6b62317

**F4 · breaking (future)**
- **What:** upstream says future versions will block encrypting to legacy keys; `ALLOW_ONLY_DECRYPT` is "the future default".
- **Effect if we stay on X25519:** `chezmoi edit`, `add --encrypt`, `re-add` and `encrypt` will fail on these files. Decrypting, and so `apply`, keeps working.
- **Lands:** dotfiles.
- **Source:** https://age-encryption.org/pq-warning

**F5 · candidate (workaround, not recommended): hide the warning**
- **What:** setting `[env] AGE_PQC_WARNINGS = "SILENCE_I_KNOW_ITS_NOT_SAFE"` in `.chezmoi.toml.tmpl` would hide it. chezmoi's `setEnvironmentVariables` calls `os.Setenv` (config.go ~L2916, v2.72.1), so age inherits the variable.
- **Why not:** it hides the signal. The repo sets neither `env` nor `scriptEnv` today, and the two are mutually exclusive.
- **Lands:** dotfiles.
- **Source:** https://github.com/FiloSottile/age/blob/v1.4.0/cmd/age/pqc.go

**F6 · breaking (security decision): the repo is public**
- **What:** `pabloimrik17/dotfiles` is PUBLIC, and 30 commits touch `*.age`. Upstream: if a legacy-key file "is public or anyway recorded by an attacker, you should assume its contents could become compromised in the future regardless of whether it is re-encrypted now". Rewriting git history doesn't help, because existing clones keep the old ciphertext.
- **What the files hold, per README** (I did not open them): trading positions (`README.md:25`), the gws OAuth client (`:211`), shell API keys (`:237`), plugin configs (`:245-249`).
- **Lands:** host config and service accounts (rotation), dotfiles.
- **Sources:** https://age-encryption.org/pq-warning · FiloSottile/age#777

**F7 · nothing to do: new binaries arrive with the upgrade**
- **What:** `age-plugin-pq`, `age-plugin-tag`, `age-plugin-tagpq` and all man pages. They are for tools that link older age libraries (such as sops); the repo uses none.
- **Lands:** the tool itself.
- **Source:** https://github.com/Homebrew/homebrew-core/commit/8dfb59adcb

**F8 · nothing to do (install cost)**
- **What:** Intel builds from source (no x86_64 macOS bottle; go is present). The work Mac pours a bottle only on Sequoia or later.
- **Lands:** the tool itself.
- **Source:** https://github.com/Homebrew/homebrew-core/blob/main/Formula/a/age.rb

**F9 · routine row bump**
- **What:** change `age|1.3.2` to `age|1.4.0` at `.chezmoitemplates/brew-versions:8` (BREW_PACKAGES entry at `run_onchange_install-packages.sh.tmpl:171`). The package is pinned.
- **Lands:** dotfiles.

**F10 · nothing to do, one line each**
- **Tag stanzas:** `p256tagv2` / `mlkem768p256tagv2` need updated hardware plugins; we use none ([3b1dac56b](https://github.com/FiloSottile/age/commit/3b1dac56b)).
- **Go API deprecations** (`ParseX25519Recipient` and friends) only touch chezmoi's built-in path ([b2e1f4317](https://github.com/FiloSottile/age/commit/b2e1f4317)).
- **Stdin/output same-file refusal:** chezmoi pipes from a `bytes.Reader`, which is never a regular file ([d7e9ffcd6](https://github.com/FiloSottile/age/commit/d7e9ffcd6)).
- **Armor line-length bound** ([1228921f3](https://github.com/FiloSottile/age/commit/1228921f3)).
- **1024-recipient header cap** ([2fceb234a](https://github.com/FiloSottile/age/commit/2fceb234a)).
- **Plugin message sanitising** ([620b91b8f](https://github.com/FiloSottile/age/commit/620b91b8f)).
- **Fewer allocations per decrypted chunk** ([69eda841f](https://github.com/FiloSottile/age/commit/69eda841f)).
- **`age-inspect`** now ignores rage's random stanzas (we don't use rage).
- **CLI:** age(1) has no flag changes, only the new env vars `AGE_PQC_REQUIRED` and `AGE_PQC_WARNINGS`. chezmoi's arguments (`--decrypt --identity`, `--armor --encrypt --recipient`) are unchanged. The identity file format is unchanged.

## Can each version read the other's files?

| Files encrypted to | Decrypt with 1.3.2 | Decrypt with 1.4.0 | chezmoi built-in (age library v1.3.2) |
|---|---|---|---|
| X25519 (today) | yes | yes, with a warning | yes |
| PQ `mlkem768x25519` | yes (since 1.3.0) | yes | decrypt yes; encrypt to an `age1pq1` `recipient` fails until the next chezmoi release |

## Which age library chezmoi includes

- chezmoi v2.72.1 and v2.74.2 both pin `filippo.io/age v1.3.2` (go.mod L24). Built-in age behaves the same across that chezmoi upgrade, and the formula upgrade doesn't touch it.
- chezmoi's unreleased commit [e217c6a1b](https://github.com/twpayne/chezmoi/commit/e217c6a1b) (2026-12-02, 34 commits after v2.74.2) bumps to age v1.4.0 and adds PQ recipient parsing to the built-in path. It also **removes `chezmoi age-keygen --pq` and `-y/--convert`**, which will break `tests/plugin-configs.test.ts:162-164` on the next chezmoi release.
- [da3406f7a](https://github.com/twpayne/chezmoi/commit/da3406f7a) (identity-file permission check for built-in age) ships in v2.74.x, not v2.72.1. Whether that fixture's identity file passes it is unverified. Both points belong to the chezmoi half of group 8.

## Candidates

- **Lock-in after migration:** `[env] AGE_PQC_REQUIRED = "ALLOW_ONLY_DECRYPT"` in `.chezmoi.toml.tmpl` would refuse any accidental return to a classic recipient. Prefer it over `YES`, which also blocks decrypting old X25519 ciphertext.
- **Check a key or file:** `AGE_PQC_REQUIRED=YES` as a one-off test of a key, and `age-inspect` on the 5 files after migration.
- **Help text:** `AGE_PQC_WARNINGS=VERBOSE` lists exactly which keys are not post-quantum.

## Uncertain

- The warning through chezmoi comes from reading the source, not from running 1.4.0.
- I don't know the work Mac's macOS version, so I can't say whether it gets a bottle.
- DATF's `chezmoi data` not decrypting is inferred from the code, not run.
- I didn't check whether `re-add --re-encrypt` handles unchanged files.
- The exact formula commit behind the Intel 1.3.2 build can't be pinned (`tap_git_head` is null).

