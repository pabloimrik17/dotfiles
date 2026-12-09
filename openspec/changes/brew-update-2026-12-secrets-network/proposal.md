# Proposal

## Why

Group 9 (Secrets and network) of the 2026-12 brew cycle (agentic-task-3x6d). 1password-cli and wget are
behind. wget's new revision moves to openssl@4, which leaves openssl@3 with no consumer on the Intel
Mac and one on the work Mac. Both hosts run openssl@3 3.6.4: the 3.6 series reached end of life on
2026-11-01, and Homebrew moved openssl@3 to the 3.5 LTS. ca-certificates was never read in the August
2026 audit.

## What Changes

- Upgrade on both hosts, Intel first: 1password-cli 2.41.0 → 2.43.0 (a prebuilt cask) and wget
  1.25.0 → 1.25.0_2 (openssl@4, new libpsl dependency; the Intel Mac builds it from source).
- Work Mac only: python@3.14 3.14.7 → its current patch (bottle). The azure-cli cask depends on it,
  and from 3.14.8_1 it links openssl@4. It stays a transitive formula, not frozen.
- Remove openssl@3 from both hosts with a plain `brew uninstall` once nothing links it, then prune
  the broken `opt/openssl@3.6` link and `etc/openssl@3`. Neither `--ignore-dependencies` nor 3.5.10.
- ca-certificates 2026-12-03 and openssl@4 4.1.1 are already installed on both hosts: read and
  verified, not upgraded. The work Mac checks that every non-Apple root of its System keychain is in
  brew's bundle.
- `op` guidance (install script and manual): on macOS 27, allow the terminal "Data shared by
  1Password" under Privacy & Security → Files & Folders.
- The `1password-cli-install` spec stops naming the version, as `linear-cli-install` does.
- `BREW_VERSIONS`: the `1password-cli` and `wget` rows take the versions installed on the Intel Mac.
- Not adopted: `op` shell plugins, `op inject --strict`, the Mozilla-only bundle. Beads tasks:
  `brew vulns` for brew reviews, 1Password Environments in monolab.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `1password-cli-install`: the spec no longer names the reference version; a new requirement covers
  the macOS 27 Files & Folders permission in the `op` guidance.

## Impact

- dotfiles: `.chezmoitemplates/brew-versions`, `run_onchange_install-packages.sh.tmpl`
  (`print_op_guidance`), `docs/manual.html`, `README.md`, `tests/install-script.test.ts`.
- Host config: openssl@3 leaves both hosts; python@3.14 moves on the work Mac; the macOS 27
  Files & Folders permission on the work Mac if `op` needs it.
- Intel Mac: one source build (wget); libpsl pours a bottle.
- monolab: nothing now. Its Varlock plugin reads `op inject` stdout only; Environments goes to a Beads
  task. DATF, knowledge: none.
- agentic-task: two Beads tasks.
