# Design

## Context

See proposal.md for motivation. State read on 2026-12-07, nothing upgraded:

|         | Intel personal Mac (reference host)              | Work Mac (arm64, macOS 27.2.1) | Candidate |
| ------- | ------------------------------------------------ | ------------------------------ | --------- |
| chezmoi | 2.72.1, source build, undeclared, not pinned      | 2.72.2, undeclared              | 2.74.2    |
| age     | 1.3.2, source build, pinned                       | 1.3.2, pinned                   | 1.4.0     |

- Nothing upstream is newer than the candidates. Neither formula has an x86_64 macOS bottle, so the
  Intel Mac builds both (small Go builds; go 1.27.4 is installed). The work Mac pours bottles.
- chezmoi runs the `age` program: `chezmoi dump-config` shows `useBuiltin: false` and
  `command: age`. It falls back to its built-in age library only when `age` is not on PATH, as on
  a fresh host before the install script runs. chezmoi 2.72.1 and 2.74.2 both vendor age 1.3.2.
- The five encrypted files are all encrypted to the classic identity (`age-inspect`):
  `encrypted_private_dot_ticker.yaml.age`, `dot_config/zsh/encrypted_private_secrets.zsh.age`,
  `dot_config/private_gws/encrypted_private_client_secret.json.age`,
  `dot_config/stonks/encrypted_private_config.json.age`,
  `dot_config/autonomous/encrypted_private_config.json.tmpl.age` (a template).
- `~/.config/chezmoi/key.txt` on the Intel Mac holds one classic identity, mode 600. The work
  Mac's mode is unchecked.
- The repo is public and 30 commits touch `*.age`. No open PR or remote branch touches `*.age` or
  `.chezmoi.toml.tmpl`. Nothing outside dotfiles reads the identity or the recipient.
- age 1.3.2 already reads and writes post-quantum identities (`AGE-SECRET-KEY-PQ-1…`) and
  recipients (`age1pq1…`, about 1,960 characters); `age-keygen -pq` exists in both versions.
- The reports behind the dossier are in `evidence/`. The age 1.4.0 binary was not run (running a
  downloaded release binary was denied in this session); every claim about it comes from its
  source at the tag. Checks that need it run in the apply, on the Intel Mac first.

## Goals / Non-Goals

Goals:

- Both Macs on chezmoi 2.74.2 and age 1.4.0, pinned, with no drift warning and no post-quantum
  warning on any chezmoi command.
- Every encrypted file in the tree readable only with the post-quantum identity.

Non-Goals:

- Rotating the credentials inside the encrypted files (Beads task, decision 8).
- Rewriting git history: existing clones keep the old ciphertext anyway.
- Adopting chezmoi's unreleased `*Jsonc` template functions (Beads task).

## Decisions

Taken in the grill of 2026-12-07 and recorded in the Inbox thread "Brew 2026-12 · chezmoi and
encryption".

1. **Move to a post-quantum identity in this change, before age 1.4.0.** age 1.4.0 prints "the
   encrypted file could be decrypted by a future quantum computer" on stderr after every decrypt
   of a classic file, so every `chezmoi apply`, `diff`, `status` and `cat` would carry it, and
   upstream will later refuse to encrypt to classic recipients. Migrating first means the warning
   never appears. Alternatives: upgrade now and migrate later (the warning meanwhile), hide it with
   `AGE_PQC_WARNINGS=SILENCE_I_KNOW_ITS_NOT_SAFE` (hides the signal), hold age at 1.3.2.
2. **Two PRs in sequence, not stacked.** PR A (this branch: the artifacts, the migration, the test
   fix, docs) merges before any upgrade, so the hosts' source holds post-quantum files when age
   1.4.0 arrives. PR B (a new branch off main) declares chezmoi and records the installed versions
   after both hosts upgrade (rule R3.4). B is written after A merges, so a stack adds nothing.
3. **The agent never handles the secret.** On the Intel Mac the agent generates the identity with
   `age-keygen -pq` into a new mode 600 file, appends it to `key.txt` and prints only the
   recipient. The owner saves the two-identity file in the password manager and pastes it on the
   work Mac. Nothing secret passes through Rex or the agent's context. One cutover: age refuses to
   mix classic and post-quantum recipients in a file, so both hosts hold both identities before A
   merges.
4. **Re-encryption runs under a temporary config.** Its identity is the two-identity `key.txt` and
   its recipient the new one, so the live config stays as is until A merges. Each file goes
   through one `decrypt | encrypt` pipeline; plaintext is never printed nor written to disk. The
   template `encrypted_private_config.json.tmpl.age` is re-encrypted the same way: `re-add`
   would refuse it and `add` would store the rendered output. The recipient is inline in
   `.chezmoi.toml.tmpl`; a `recipientsFile` would need one more deployed file.
5. **`chezmoi init` right after each host pulls A, before any other chezmoi command.** The rendered
   `chezmoi.toml` keeps the classic recipient until then, and `chezmoi edit` would encrypt to it.
   chezmoi warns "config file template has changed" on every command meanwhile; the apply checks
   `chezmoi dump-config` for the new recipient and the `[env]` entry.
6. **`AGE_PQC_REQUIRED = "ALLOW_ONLY_DECRYPT"` in `[env]`.** Once a host runs age 1.4.0, chezmoi
   cannot encrypt to a classic recipient, for instance an old template revision brought back. It
   does not guard a missed `chezmoi init` (the variable and the recipient render together;
   decision 5 does), and age 1.3.2 ignores it. `[env]` reaches every command and script chezmoi
   runs, which is harmless; the repo sets neither `env` nor `scriptEnv`, which exclude each other.
   Alternative: `YES`, which also blocks decrypting classic files.
7. **The classic identity leaves both hosts.** Once both decrypt with the post-quantum identity, the
   owner stores the classic one as a separate password-manager item, then it is removed from
   `key.txt`. A classic file that comes back then fails loudly instead of decrypting with a warning.
8. **The public history is an accepted risk.** Re-encrypting protects new commits only. No quantum
   computer can read the old ciphertext today and this upgrade does not widen the exposure.
   Rotating the long-lived credentials (the shell API keys, the gws OAuth client) is a separate
   security decision, filed as a Beads task.
9. **chezmoi enters the freeze like dolt.** Undeclared and unpinned until B, it is upgraded with
   `brew upgrade chezmoi`, not `brew-upgrade-pinned`. The README keeps `brew install chezmoi`
   before the first apply; the freeze then pins it and reports drift like any package on a fresh
   host. No new term: chezmoi moves from undeclared to frozen package.
10. **A fresh host decrypts with chezmoi's built-in age, so the identity must be mode 600.** chezmoi
    2.74.0 refuses a group- or world-readable identity file there (twpayne/chezmoi@da3406f7). The
    built-in decrypts post-quantum identities (age library 1.3.2). It cannot encrypt to an
    `age1pq1` recipient until chezmoi vendors age 1.4.0 (unreleased e217c6a1), which matters only
    on a host without `age`, and such a host only decrypts at bootstrap.
11. **The CI test reads the `# public key:` line.** `chezmoi age-keygen` writes it at v2.74.2 and at
    e217c6a1, which drops `--convert` and `--pq` and keeps `--output` as a global flag. CI keeps
    installing the latest chezmoi as an early warning.
12. **Per host: age, then chezmoi; Intel first.** age is verified with a chezmoi already known to
    work. Checks after each package: `chezmoi diff` shows nothing unexpected (on the work Mac,
    ignoring `~/.gitconfig`, the gh-dash config and `review-team.md`); `chezmoi cat` of each
    encrypted target hashes as in the baseline; `chezmoi data --format json` gives the host's
    `machineType` (the DATF contract); `chezmoi doctor` shows no new failure. After age: no
    post-quantum warning on stderr. After chezmoi: `chezmoi status` and
    `chezmoi apply --dry-run --verbose` match the baseline (state-file compatibility).
13. **Candidates.** Documented: the `Skip-conflicts` choice of the apply prompt. Not adopted:
    `chezmoi push` (its generated message fails commitlint), `doctor --check`, the
    `age-plugin-pq`/`tag`/`tagpq` binaries the formula now installs. Beads task: the `*Jsonc`
    functions, which must keep the fail-closed behaviour of today's `modify_` merges.
14. **Vocabulary.** GLOSSARY.md gains Identity, Recipient and Classic identity. The spec drops
    "per-host": one identity serves every host; each host only keeps a copy.

## Changelog dossier

Classes: adopt, simplify, remove a workaround, breaking, nothing to do. Findings with sources are in
`evidence/<package>.md`.

### age 1.3.2 → 1.4.0 (one release, 20 commits; formula revisions)

| Finding                                                                                    | Class                              | Lands in                  |
| ------------------------------------------------------------------------------------------ | ---------------------------------- | ------------------------- |
| Post-quantum warning on stderr after decrypting a classic file and encrypting to one        | breaking (decision 1)              | dotfiles, host config     |
| `age-keygen` generates post-quantum identities by default (`-pq=false` for classic)        | breaking, docs and spec (D10, D14) | dotfiles                  |
| Future versions refuse to encrypt to classic recipients (`ALLOW_ONLY_DECRYPT` default)      | breaking, future (decision 1)      | dotfiles                  |
| `AGE_PQC_REQUIRED` / `AGE_PQC_WARNINGS`                                                    | adopt the first (decision 6)       | dotfiles                  |
| Public repo: classic ciphertext in history                                                  | breaking, accepted (decision 8)    | agentic-task (Beads task) |
| Formula builds `extra/`: `age-plugin-pq`, `age-plugin-tag`, `age-plugin-tagpq`, man pages | nothing to do                      | the tool                  |
| Tag stanzas, Go API deprecations, armor and header bounds, plugin message sanitising        | nothing to do                      | —                         |
| File and identity formats unchanged; 1.3.2 and 1.4.0 read each other's files                | nothing to do                      | —                         |
| No x86_64 macOS bottle; arm64_sonoma dropped                                                | breaking (build)                   | Intel Mac                 |

### chezmoi 2.72.1 → 2.74.2 (8 releases, 153 commits)

| Finding                                                                                        | Class                       | Lands in                |
| ---------------------------------------------------------------------------------------------- | --------------------------- | ----------------------- |
| Unreleased e217c6a1: `age-keygen` drops `--convert`/`--pq`; built-in age accepts `age1pq1`  | breaking, CI (decision 11)  | dotfiles tests          |
| 2.74.0: built-in age refuses a group- or world-readable identity                                 | breaking, fresh host (D10)  | dotfiles spec, host     |
| 2.73.1: entry-state types refactored; stored strings unchanged                                  | nothing to do; checked (12) | apply check             |
| 2.74.0: `chezmoi remove` removed                                                                | nothing to do: unused       | —                       |
| 2.74.0: `Skip-conflicts` in the apply prompt                                                    | adopt, docs (decision 13)   | dotfiles manual         |
| 2.73.0/2.74.2: `chezmoi push`, always pushing                                                    | candidate, not adopted      | —                       |
| 2.74.2: `doctor --check` and a `bin-sh` check                                                   | candidate, not adopted      | —                       |
| `chezmoi data`, template functions we use, `promptChoiceOnce`, `modify_` contract unchanged   | nothing to do               | DATF: none              |
| `init --apply` fixes, `chezmoi git` no longer creates the source dir, externals, exact\_       | nothing to do: unused       | —                       |
| 2.73.3: upstream builds with Go 1.27.3; brew rebuilds with go 1.27.4 (today's binary: go1.27.1) | adopt (arrives)             | the tool                |
| 2.74.0: no bare `chezmoi-darwin-amd64` asset any more                                           | nothing to do: brew         | —                       |
| Unreleased: `parseJsonc`/`patchJsonc` and path functions                                        | candidate (decision 13)     | agentic-task (Beads)    |
| Formula: fetch phase and `deny_network_access!`; no x86_64 macOS bottle                          | breaking (build)            | Intel Mac               |

## Risks / Trade-offs

- [The work Mac lacks the post-quantum identity when A merges] → its `chezmoi apply` cannot
  decrypt, exits non-zero and writes nothing. A merges only after the identity count on the work
  Mac reads one classic and one post-quantum line.
- [A host misses `chezmoi init`] → `chezmoi edit` re-encrypts to the classic recipient, and the
  README's `chezmoi git push` flow puts that file on the public main before CI's encrypted-files
  test can object. The apply runs `chezmoi init` right after the pull, before any edit, and checks
  `dump-config` (tasks 4.1, 4.2); chezmoi warns on every command until then.
- [Plaintext leaks during re-encryption] → one pipeline per file, nothing printed or written; the
  owner runs it if auto mode blocks the agent.
- [The classic identity is lost] → it is stored as its own password-manager item before it leaves
  `key.txt`.
- [age 1.4.0 differs from the source reading] → Intel first; a warning or a failed decrypt stops
  the apply before the work Mac.
- [A PR or branch with classic ciphertext merges after A] → the encrypted-files test fails it;
  open PRs are checked again before A merges.
- [The next chezmoi release reaches CI before A merges] → CI fails on `--convert` until A lands.
- [An Intel source build fails] → stop before the work Mac and report in the thread (rule R4).

## Migration Plan

1. Both hosts hold the classic and the post-quantum identity.
2. PR A merges; each host pulls it and runs `chezmoi init`; both decrypt every file.
3. The classic identity moves to its own password-manager item and leaves both `key.txt` files.
4. Intel: age, then chezmoi. Work Mac: the same.
5. PR B merges; `chezmoi update` on both hosts pins chezmoi; the change is archived.

Rollback before step 4: revert A, restore the classic identity from the password manager and run
`chezmoi init` on each host before any other chezmoi command, so the rendered recipient is classic.
After step 4 brew offers no older version (rule R8): a failure stops the apply and is reported.
