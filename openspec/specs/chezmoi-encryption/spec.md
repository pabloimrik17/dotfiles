# Capability: chezmoi-encryption

## Purpose

age-based encryption convention for chezmoi-managed secrets in this repository — post-quantum public recipient committed, one private identity copied to every host, documented bootstrap flow.

## Requirements

### Requirement: age is the encryption backend for this repository

The chezmoi configuration in `.chezmoi.toml.tmpl` SHALL set `encryption = "age"` so that any file in the source tree whose name begins with `encrypted_` and ends with `.age` is decrypted on `chezmoi apply` and re-encrypted on `chezmoi re-add --encrypt`. The repository SHALL NOT use gpg encryption.

#### Scenario: Encryption setting is committed

- **WHEN** `.chezmoi.toml.tmpl` is rendered on any host
- **THEN** the resulting `~/.config/chezmoi/chezmoi.toml` sets `encryption = "age"` at the top level

#### Scenario: gpg backend is not configured

- **WHEN** `.chezmoi.toml.tmpl` is read
- **THEN** the file does not contain a `[gpg]` block or any `gpg.recipient`, `gpg.symmetric`, or `encryption = "gpg"` setting

### Requirement: The age recipient is committed and one identity serves every host

The `.chezmoi.toml.tmpl` SHALL contain an `[age]` block declaring `identity = "~/.config/chezmoi/key.txt"` and `recipient = "<the user's post-quantum age recipient, an age1pq1... string>"`. The recipient is safe to commit. The identity SHALL NEVER be committed: one identity serves every host, backed up in the password manager and copied to `~/.config/chezmoi/key.txt` on each host before `chezmoi apply` runs there. No host keeps a classic identity.

#### Scenario: Recipient is present in the template

- **WHEN** `.chezmoi.toml.tmpl` is rendered
- **THEN** the resulting config contains an `[age]` table with both `identity` and `recipient` set
- **AND** the recipient is post-quantum: it begins with `age1pq1`

#### Scenario: Identity file is not committed

- **WHEN** the repository tree is inspected
- **THEN** no file at any path matching `key.txt`, `*.age.key`, `chezmoi.toml` (outside `.chezmoi.toml.tmpl`), or any directory under `.config/chezmoi/` is committed

#### Scenario: Identity file permissions are restrictive on the host

- **WHEN** the user generates the identity via `age-keygen -pq -o ~/.config/chezmoi/key.txt`
- **THEN** the file is created with mode 600 (or tightened to 600 immediately afterwards via the documented bootstrap step)

#### Scenario: No classic identity on a host

- **WHEN** `~/.config/chezmoi/key.txt` is read on a host after the move to the post-quantum identity
- **THEN** every identity it holds is post-quantum (`AGE-SECRET-KEY-PQ-1…`)
- **AND** the classic identity exists only as a separate item in the password manager

### Requirement: Encrypted files use the chezmoi naming convention

Encrypted files in the source tree SHALL use the chezmoi naming convention: a filename prefix of `encrypted_` and a filename suffix of `.age`. chezmoi resolves the target path by stripping the prefix, applying the standard `dot_` translation if present, and stripping the `.age` suffix. The repository SHALL NOT use any custom encryption scheme or rename-on-deploy logic outside this convention.

#### Scenario: Encrypted ticker config follows the naming convention

- **WHEN** the source tree is inspected
- **THEN** the file at `encrypted_private_dot_ticker.yaml.age` exists and chezmoi maps it to the target `~/.ticker.yaml`

### Requirement: Bootstrap flow is documented in README and manual

The README and `docs/manual.html` SHALL include, in a conspicuous block, the bootstrap of the age identity: (a) generate it with `age-keygen -pq -o ~/.config/chezmoi/key.txt`; (b) back the file up to a password manager **immediately**; (c) copy it to `~/.config/chezmoi/key.txt` with mode 600 on every new machine before the first `chezmoi apply`; (d) warn that losing the identity without a backup makes every committed `.age` file unrecoverable.

#### Scenario: README explains the bootstrap

- **WHEN** the README is read
- **THEN** a section describes how to generate, back up, and propagate the age identity to new machines
- **AND** it states that mode 600 is required, not only advised

#### Scenario: Manual covers the same bootstrap

- **WHEN** `docs/manual.html` is rendered
- **THEN** the same bootstrap procedure (or a link to a single canonical block) is present

### Requirement: The first apply on a host decrypts with an identity of mode 600

On a fresh host the first `chezmoi apply` runs before the install script installs `age`, so chezmoi decrypts with its built-in age, which refuses an identity file readable by group or others. The identity file SHALL have mode 600 before the first apply.

#### Scenario: Fresh host with a restrictive identity

- **WHEN** `chezmoi apply` runs on a host without the `age` program and `~/.config/chezmoi/key.txt` has mode 600
- **THEN** chezmoi decrypts every encrypted file with the post-quantum identity and writes its target

#### Scenario: Fresh host with a loose identity

- **WHEN** `chezmoi apply` runs on a host without the `age` program and the identity file grants group or world permissions
- **THEN** chezmoi exits non-zero reporting that the identity file has group and/or world permissions
- **AND** no encrypted target is written

### Requirement: Every encrypted file is encrypted only to the post-quantum recipient

Every `encrypted_*.age` file in the source tree SHALL be ASCII-armored and encrypted only to the post-quantum recipient. age refuses to mix post-quantum and classic recipients in one file, so a file holds either kind, never both.

#### Scenario: Encrypted files carry only post-quantum stanzas

- **WHEN** the header of each `encrypted_*.age` file in the source tree is decoded
- **THEN** the file is armored and every recipient stanza in it is post-quantum (`mlkem768x25519`)

### Requirement: Encryption refuses a classic recipient

The rendered chezmoi config SHALL set `AGE_PQC_REQUIRED = "ALLOW_ONLY_DECRYPT"` in its `[env]` table. With age 1.4.0 or later, chezmoi then cannot encrypt to a classic recipient, while decryption is not blocked.

#### Scenario: The config template sets the requirement

- **WHEN** `.chezmoi.toml.tmpl` is rendered
- **THEN** the resulting config has an `[env]` table with `AGE_PQC_REQUIRED = "ALLOW_ONLY_DECRYPT"`

#### Scenario: Encrypting to a classic recipient fails

- **WHEN** chezmoi encrypts with age 1.4.0 or later under a config whose recipient is classic and whose `[env]` sets the requirement
- **THEN** age refuses to encrypt to a recipient that is not post-quantum and chezmoi exits non-zero

#### Scenario: Decrypting is not blocked

- **WHEN** chezmoi decrypts an encrypted file with age 1.4.0 or later under the rendered config
- **THEN** decryption succeeds and prints no post-quantum warning
