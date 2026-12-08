# Proposal

## Why

Group 8 (chezmoi and encryption) of the 2026-12 brew cycle (agentic-task-3x6d). age 1.4.0 warns on
every decrypt of a file encrypted to a classic identity, and all five encrypted files in this
public repo are. Upstream will later refuse to encrypt to classic recipients, which would break
`chezmoi edit` on them. chezmoi enters the freeze (rule R1), and its next release breaks a CI test.

## What Changes

- Move to a post-quantum identity before age is upgraded: a new `age1pq1…` recipient in
  `.chezmoi.toml.tmpl`, the five `.age` files re-encrypted to it, and the classic identity
  removed from both hosts and kept apart in the password manager.
- `.chezmoi.toml.tmpl` sets `AGE_PQC_REQUIRED=ALLOW_ONLY_DECRYPT` in `[env]`: with age 1.4.0 a
  classic recipient can no longer be encrypted to.
- Upgrade on both hosts, Intel first: age 1.3.2 → 1.4.0, then chezmoi 2.72.1/2.72.2 → 2.74.2. Both
  build from source on the Intel Mac.
- chezmoi enters the freeze like dolt did: declared in `BREW_PACKAGES` with a `BREW_VERSIONS` row.
  The README still installs it by hand before the first apply.
- `tests/plugin-configs.test.ts` reads the recipient from the generated identity file instead of
  `chezmoi age-keygen --convert`, which the next chezmoi release removes. CI keeps the latest
  chezmoi.
- Two PRs in sequence, not stacked: A (the migration) merges before any upgrade, B (the freeze rows)
  after both hosts are upgraded.
- **BREAKING** The bootstrap generates the identity with `age-keygen -pq`, and its mode 600 is
  required: on a fresh host the first apply decrypts with chezmoi's built-in age, which refuses a
  group- or world-readable identity.
- Risk accepted: ciphertext encrypted to the classic identity stays in the public git history.
  Rotating the credentials it holds is decided in a separate Beads task.
- Documented: the `Skip-conflicts` choice of chezmoi's apply prompt. Not adopted: `chezmoi push`,
  `doctor --check`, the `age-plugin-*` binaries, `AGE_PQC_WARNINGS`. The `*Jsonc` template
  functions of the next chezmoi release go to a Beads task.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `chezmoi-encryption`: the recipient is post-quantum and one identity serves every host; new
  requirements for the identity's mode on the first apply, for post-quantum-only encrypted files
  and for refusing classic recipients; the bootstrap uses `age-keygen -pq`.
- `brew-version-pins`: chezmoi is frozen as a declared package.

## Impact

- dotfiles: `.chezmoi.toml.tmpl`, the five `encrypted_*.age` files,
  `run_onchange_install-packages.sh.tmpl` (`BREW_PACKAGES`, the CLI tools lines),
  `.chezmoitemplates/brew-versions`, `tests/plugin-configs.test.ts`, `tests/install-script.test.ts`,
  a new encryption test, `README.md`, `docs/manual.html`, `GLOSSARY.md` (Identity, Recipient,
  Classic identity).
- Host config: `~/.config/chezmoi/key.txt` and the rendered `chezmoi.toml` on both hosts; the
  password manager keeps the new identity and, as a separate item, the classic one.
- Intel Mac: two small Go builds; go 1.27.4 is installed.
- DATF: none. It reads only `machineType` from `chezmoi data`, unchanged in the range, and its
  plugins read the configs chezmoi deploys. monolab, knowledge: none.
- agentic-task: two Beads tasks (credential rotation, `*Jsonc` functions).
