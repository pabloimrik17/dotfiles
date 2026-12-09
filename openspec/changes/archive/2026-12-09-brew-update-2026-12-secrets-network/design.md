# Design

## Context

See proposal.md for motivation. State read on 2026-12-08, nothing upgraded:

|                 | Intel personal Mac (reference host) | Work Mac (arm64, macOS 27.2.1)      | Candidate       |
| --------------- | ----------------------------------- | ----------------------------------- | --------------- |
| 1password-cli   | 2.41.0, cask, pinned                | 2.41.0, cask, pinned                | 2.43.0          |
| wget            | 1.25.0, pinned, links openssl@3     | 1.25.0, pinned, links openssl@3     | 1.25.0_2        |
| python@3.14     | not installed                       | 3.14.7, not pinned, links openssl@3 | current patch   |
| openssl@3       | 3.6.4; users: wget                  | 3.6.4; users: wget, python@3.14     | removed         |
| openssl@4       | 4.1.1                               | 4.1.1                               | already current |
| ca-certificates | 2026-12-03                          | 2026-12-03                          | already current |

- Earlier groups' upgrades already pulled ca-certificates and openssl@4 to their targets on both hosts.
  Group 3 read openssl@4 4.0.3 → 4.1.1 (archived change `brew-update-2026-12-git`).
- python@3.14 is on the work Mac only because the `azure-cli` cask declares
  `depends_on formula: "python@3.14"`. `az` runs `opt/python@3.14/libexec/bin/python` against its
  bundled packages; their 12 native modules are cp314/abi3 and link no Homebrew OpenSSL.
- The Intel Mac has no Mach-O outside the Cellar that links openssl@3. The work Mac has not been
  swept.
- Correction to the task: eza's install receipt on the Intel Mac does not list openssl@3 (its
  `sbom.spdx.json` does, and no dependency logic reads that file). The work Mac's receipt is unchecked.
- The reports behind the dossier, with a source for every claim, are in `evidence/`.

## Goals / Non-Goals

Goals:

- Both Macs on 1password-cli 2.43.0 and wget 1.25.0_2, pinned, with no drift warning.
- No openssl@3 on either host; nothing linking it is left behind.

Non-Goals:

- Freezing python@3.14 or ca-certificates: both stay transitive.
- Upgrading azure-cli (2.94.0 → 2.94.1 is outstanding; it is a work-only cask outside this cycle).
- Adopting 1Password Environments or `brew vulns` (Beads tasks).

## Decisions

Taken in the grill of 2026-12-08 and recorded in the Inbox thread "Brew 2026-12 · Secrets and network".

1. **Remove openssl@3 with a plain `brew uninstall`, dry run first.** `--ignore-dependencies` returns
   before Homebrew prunes stale receipt entries and checks dependents (`uninstall.rb:166`). A stale
   entry left behind makes `brew missing` and `brew doctor` suggest `brew install openssl@3`, which on
   the Intel Mac builds 3.5.10 from source. Afterwards `brew cleanup --prune-prefix` removes the
   broken `opt/openssl@3.6` link, and `etc/openssl@3` goes once it is shown to hold only defaults.
   Alternatives: `--ignore-dependencies`; upgrading to 3.5.10, a source build of a formula nothing
   will use.
2. **python@3.14 joins the group on the work Mac.** It is openssl@3's last consumer there; removing
   openssl@3 first breaks `az`. Its current patch links openssl@4 and fixes several CVEs (3.14.8 to
   3.14.11; 3.14.11 fixes a regression that affects only 3.14.10). Not pinned, so plain
   `brew upgrade python@3.14`. From 3.14.8_2 it is an altinstall: `bin/python3` now belongs to
   python@3.15, so the apply compares `command -v python3` before and after. No repo calls
   `python3`. Alternatives: keep openssl@3 3.6.4 on the work Mac (end of life since 2026-11-01,
   without 3.6.5's High fixes or the 2026-12-01 batch); upgrade it to 3.5.10 there.
3. **Consumers move first, then openssl@3 goes; Intel first.** Intel: wget → openssl@3 →
   1password-cli. Work Mac: python@3.14 → wget → openssl@3 → 1password-cli. Before each uninstall,
   `brew uses --installed openssl@3` must print nothing.
4. **The work Mac is swept before its uninstall.** Brew's dependents check cannot see native gems,
   node addons or runtimes built by mise that link `opt/openssl@3`. The sweep repeats the Intel one
   (`evidence/openssl-wget-python.md`, item 5); any hit stops the apply.
5. **The `1password-cli-install` spec stops naming the version.** It reads "one row holding the
   reference version", as `linear-cli-install` has since group 2, so a bump needs no spec delta. The
   README and the manual name the row, not the number.
6. **The `op` guidance gains the macOS 27 permission.** 1Password's app-integration docs: on macOS 27,
   `op` can report "No accounts configured" with the integration on, because macOS blocks the
   terminal from the app's data; the fix is System Settings → Privacy & Security → Files & Folders →
   the terminal → "Data shared by 1Password". One line in `print_op_guidance` (shared by both
   branches) and one row in the manual. The apply checks `op vault list` on the work Mac; the owner
   turns the permission on if it fails.
7. **The work Mac's bundle is checked for non-Apple roots.** Since ca-certificates 2026-10-20 the
   post-install hashes each certificate's public key to exclude three roots, and drops a certificate
   without a message if that step fails. The Intel Mac lost none (158 keychain certificates, every
   absence explained). On the work Mac, every non-Apple root in the System keychain that passes the
   formula's own filters must be in `cert.pem`. A root installed after ca-certificates is fixed with
   `brew postinstall ca-certificates`; a root dropped by the filter stops the apply, since rerunning
   gives the same result.
8. **One PR after both hosts upgrade** (rule R3.4): the two version rows, the guidance line, README,
   manual, test and spec delta. The guidance could ship alone, but nothing gains from it.
9. **Candidates.** Beads tasks: `brew vulns` (Homebrew 7's vulnerability scan, JSON output) as input to
   brew reviews (agentic-task-fv2c); 1Password Environments in monolab, which needs the admin policy
   and the Varlock 1Password plugin at 2.0.6 or later (agentic-task-opec). Not adopted: `op` shell plugins (they need `~/.config/op/plugins.sh`,
   which the repo does not manage), `op inject --strict` (we generate no files with `op inject`), the
   Mozilla-only bundle (it would drop a corporate root on the work Mac).
10. **Vocabulary.** No new term: openssl@3 is a transitive formula that loses its last dependent.

## Changelog dossier

Classes: adopt, simplify, remove a workaround, breaking, nothing to do. Sources are in
`evidence/<package>.md`.

### 1password-cli 2.41.0 → 2.43.0 (cask; 2.41.1, 2.42.0, 2.43.0)

| Finding                                                                                                                                                                  | Class                      | Lands in                       |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------- | ------------------------------ |
| Cask commits change only version and sha256; prebuilt zip for both archs, no `depends_on macos`                                                                          | nothing to do              | the tool                       |
| 2.41.1: Go security fixes                                                                                                                                                | nothing to do              | the tool                       |
| Our contract (Settings → Developer → Integrate with 1Password CLI, Touch ID, `op vault list`, no `op update`, nothing under `~/.config/op`) still matches the docs       | nothing to do              | —                              |
| macOS 27: "No accounts configured" until the terminal gets "Data shared by 1Password" (docs, any version)                                                                | adopt (D6)                 | dotfiles; work Mac host config |
| 2.43.0: `op environment read` deprecated, removed 2027-01-20 (by date). Varlock plugin 2.0.4 in monolab calls it only in `opLoadEnvironment`, which monolab does not use | nothing to do, watch       | monolab                        |
| 2.43.0: `op inject` warns on stderr; `--strict` opt-in. Varlock reads stdout on exit 0                                                                                   | nothing to do              | monolab                        |
| 2.43.0: Environments GA (create/get/list/edit/delete), `op run --environment`, MCP server, `.env` mount                                                                  | candidate, Beads task (D9) | monolab                        |
| 2.42.0: shell plugins for npm/pnpm, Netlify, Doppler, xAI Grok, Postman, `hf`; plugin renames                                                                            | not adopted (D9)           | —                              |
| 2.42.0: address-field fix in `op read` and `op item get` (helps the Raycast extension)                                                                                   | nothing to do              | host config                    |
| Docs moved to www.1password.dev; our developer.1password.com links redirect                                                                                              | nothing to do              | —                              |

### wget 1.25.0 → 1.25.0_2 (revision bump; 1.25.0_1 never existed)

| Finding                                                                                                        | Class                                                 | Lands in   |
| -------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- | ---------- |
| Links openssl@4 with an upstream backport that only disables SSLv3 (Homebrew/homebrew-core#312755)             | adopt (D3)                                            | the tool   |
| New dependency libpsl, `--with-libpsl`: rejects cookies set on public suffixes (Homebrew/homebrew-core#289396) | nothing to do                                         | the tool   |
| No macOS x86_64 bottle: the Intel Mac builds it; pkgconf is installed, libpsl pours a bottle                   | breaking (build)                                      | Intel Mac  |
| `compatibility_version 1`, mirrors, DSL refactors                                                              | nothing to do                                         | —          |
| The row becomes `wget                                                                                          | 1.25.0_2`; revision suffixes already work (`cocoapods | 1.17.0_1`) | nothing to do | dotfiles |

### openssl@3 3.6.4 → removed

| Finding                                                                                                                                                                           | Class                        | Lands in    |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- | ----------- |
| Homebrew/homebrew-core#316109: openssl@3 is the 3.5 LTS with `version_scheme 1`, so `brew outdated` lists 3.6.4 < 3.5.10; a manual `brew upgrade` would build it on the Intel Mac | breaking, avoided (D1)       | host config |
| OpenSSL 3.6 end of life 2026-11-01; 3.6.4 misses 3.6.5 (worst High) and the 2026-12-01 batch                                                                                      | breaking (security) (D1, D2) | host config |
| New formula openssl@3.6 (deprecated 2026-11-01); `openssl@3.5` is an alias of openssl@3                                                                                           | nothing to do                | —           |
| `--ignore-dependencies` skips receipt pruning and the dependents check                                                                                                            | breaking, avoided (D1)       | apply       |
| Leftovers: broken `opt/openssl@3.6` link (read from source), `etc/openssl@3` with defaults only                                                                                   | nothing to do (D1)           | host config |

### python@3.14 3.14.7 → current patch (work Mac only)

| Finding                                                                                                                                                        | Class                  | Lands in |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- | -------- |
| 3.14.8_1 links openssl@4 (Homebrew/homebrew-core#316286)                                                                                                       | adopt (D2)             | work Mac |
| 3.14.8_2: altinstall; `bin/python3`, `pip3` belong to python@3.15                                                                                              | breaking, checked (D2) | work Mac |
| 3.14.8: `/Library/Python/3.14/site-packages` no longer moved to the end of `sys.path`                                                                          | nothing to do          | —        |
| 3.14.8 to 3.14.11: CVE fixes in `ssl`, `urllib`, `tempfile`, `tarfile`, `http.cookies`, `imaplib`, `socket`; 3.14.10 rejects compromised eMudhra intermediates | nothing to do          | the tool |
| azure-cli 2.94.0 survives a 3.14 patch upgrade (cp314/abi3 modules, no Homebrew OpenSSL)                                                                       | nothing to do          | —        |

### ca-certificates 2026-05-14 → 2026-12-03 (includes the August 2026 debt)

| Finding                                                                                                                                                        | Class                      | Lands in               |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------- | ---------------------- |
| 10-20: post-install drops a certificate silently if its key hash fails (Homebrew/homebrew-core#319674)                                                         | breaking, latent (D7)      | work Mac host config   |
| 10-20: excludes AAA Certificate Services and two emSign roots by key; no host we use depends on them                                                           | nothing to do              | the tool               |
| Roots added: SECOM TLS RSA/ECC 2024, Telia RSA/EC v3. Removed or no longer trusted for TLS: 12, among them Entrust 2006, Buypass, QuoVadis G3, emSign C1/C3/G3 | nothing to do              | the tool               |
| Date-limited distrust (Izenpe, Firmaprofesional, DigiCert Trusted Root G4, emSign G1) is lost in PEM                                                           | nothing to do              | —                      |
| On macOS the bundle is Apple's roots plus Mozilla's; roots Mozilla dropped but Apple trusts stay                                                               | nothing to do              | —                      |
| 07-30: post-install is a Bash script; `brew postinstall ca-certificates` needs no `brew ruby`                                                                  | nothing to do (D7 uses it) | the tool               |
| All 24 hosts we use (GitHub, ghcr, brew, npm, PyPI, Anthropic, 1Password, GNU, Azure) verify against the new bundle                                            | nothing to do              | —                      |
| Readers: wget, python, the openssl CLIs. git, gh, curl and node use other trust stores                                                                         | nothing to do              | —                      |
| Correction: the August dossier called it a revision-only rebuild; 05-14 → 07-16 removed 2 roots, without impact                                                | nothing to do              | dotfiles (this change) |

### openssl@4 4.0.3 → 4.1.1

Read in group 3 (archived change `brew-update-2026-12-git`) and already installed on both hosts.

Looked for and not found across the group: a removed or renamed `op` command, flag or setting we
use; a new minimum macOS; a consumer of `op` or `wget` in DATF, knowledge or agentic-task; a
Mach-O outside the Cellar on the Intel Mac that links openssl@3.

## Risks / Trade-offs

- [The work Mac sweep finds a non-brew openssl@3 user] → stop before the uninstall and decide in the
  thread; openssl@3 stays until it moves.
- [`python3` changes target on the work Mac] → compared before and after; nothing in our repos calls
  it, so a change is reported, not reverted.
- [A corporate root is missing from the bundle] → D7: postinstall if the root came after
  ca-certificates' install, otherwise stop and ask.
- [Targets move before the apply] → rule R3.1: review the new releases and send them to the thread.

## Apply notes (2026-12-08 and 2026-12-09)

- D1: both Macs keep `etc/openssl@3` (owner). The `cryptography` wheels bundled in azure-cli, pipx
  and uv link OpenSSL statically with `/opt/homebrew/etc/openssl@3` as their default certificate
  path. `brew uninstall` removed the `opt/openssl@3*` links; prune listed only unrelated empty
  directories, so it was not run.
- D2: formulae.brew.sh stayed at its 2026-12-08 17:25 UTC build for about 11 hours, so brew offered
  3.14.10 while homebrew-core had 3.14.11. The work Mac waited for 3.14.11. Its dry run also listed
  sqlite 3.54.1 → 3.55.0 (owner agreed).
- D3: work Mac order was wget → 1password-cli → python@3.14 → openssl@3; neither of the first two
  depends on python.
- D4: the sweep found two orphaned pyenv CPythons (3.11.15, 3.12.0) linking openssl@3, with no
  pyenv, shims or `.python-version` using them. `~/.pyenv` was removed (owner). A later pass over
  `~/Library/Application Support` found no Mach-O hit.
- D6: `op vault list` worked on the work Mac without the Files & Folders step. An earlier
  "authorization timeout" came from running it on the Intel Mac while the owner was away from it.
- D7: the work Mac's System keychain holds no root that passes the formula's filters; nothing was
  missing from `cert.pem`.
