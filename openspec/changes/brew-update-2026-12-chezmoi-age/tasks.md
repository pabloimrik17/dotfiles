# Tasks

Run every brew command through `zsh -ic '…'` (rule R10), with `HOMEBREW_NO_AUTO_UPDATE=1` except in
1.1. On the work Mac, work in a tab you open and close in its Dotfiles Rex session (rule R5). Set
`DOTFILES_BREW_SYNC=no` on every `chezmoi update`; on the work Mac pull the source and apply only
this group's paths with `chezmoi apply --no-tty <paths>` (Beads memory work-mac-chezmoi-local-drift).
No other apply of the cycle runs at the same time (rule R6). "13 GiB free" means
`df -g /System/Volumes/Data` shows at least 13 available.

Never print an identity or a decrypted file: count identity lines with `grep -c`, compare decrypted
targets by `shasum`, and pass `--exclude=encrypted` to `chezmoi diff` and to
`chezmoi apply --dry-run --verbose`. "The checks" are those of design decision 12. Steps marked
"Owner:" need the owner; ask in the inbox thread "Brew 2026-12 · chezmoi and encryption" and wait.

## 1. Before anything changes

- [x] 1.1 On both hosts run `brew update && brew outdated`; confirm brew offers chezmoi 2.74.2 and
      age 1.4.0. If either moved, review the new releases as in design.md, including what else
      could interest us, send anything breaking or worth adopting to the thread and wait.
- [x] 1.2 Confirm the work Mac is reachable through Rex (rule R4). On both hosts
      `stat -f %Sp ~/.config/chezmoi/key.txt` prints `-rw-------`; otherwise `chmod 600` it and
      say so in the thread (decision 10).
- [x] 1.3 Baseline on each host, saved in the scratchpad: `chezmoi status`,
      `chezmoi apply --dry-run --verbose --exclude=encrypted`,
      `chezmoi data --format json | jq -r .machineType`, `chezmoi doctor`, and
      `chezmoi cat <target> | shasum` for the five encrypted targets.

## 2. Post-quantum identity on both hosts

- [x] 2.1 Intel: in a new mode 700 directory in the scratchpad run `age-keygen -pq -o id.txt`,
      append `id.txt` to `~/.config/chezmoi/key.txt` and delete the directory. Record the
      `age1pq1…` line of `age-keygen -y ~/.config/chezmoi/key.txt`. Verify
      `grep -c '^AGE-SECRET-KEY-1' key.txt` and `grep -c '^AGE-SECRET-KEY-PQ-1' key.txt` both print
      1 and the mode is still `-rw-------`.
- [ ] 2.2 Owner: save the whole `key.txt` in the password manager, replacing the item, and paste it
      into the work Mac's `~/.config/chezmoi/key.txt` with mode 600. Verify through Rex the same
      two counts and the mode on the work Mac.

## 3. PR A, from this branch

Use the experiments:writing-comments skill for every comment touched.

- [x] 3.1 `.chezmoi.toml.tmpl`: `recipient` becomes the `age1pq1…` recipient; add an `[env]` table
      with `AGE_PQC_REQUIRED = "ALLOW_ONLY_DECRYPT"`. Verify the config rendered as in
      `tests/claude-swap.test.ts` holds both, and the file is byte-identical after the commit hooks.
- [x] 3.2 Re-encrypt the five files (decision 4). Write a temporary config in the scratchpad with
      `encryption = "age"`, the identity `~/.config/chezmoi/key.txt` and the new recipient. For each
      source file run one pipeline:
      `set -o pipefail; chezmoi decrypt <src> | chezmoi --config <tmp> encrypt --output <src>.new && mv <src>.new <src>`.
      Owner: run it if auto mode blocks the agent. Verify for each file that `age-inspect` reports
      post-quantum only, the file starts with `-----BEGIN AGE ENCRYPTED FILE-----`, and
      `chezmoi --source <this worktree> cat <target> | shasum` matches the 1.3 baseline. Delete the
      temporary config.
- [x] 3.3 `tests/plugin-configs.test.ts`: take the recipient from the `# public key:` line of the
      file `chezmoi age-keygen --output` writes, not from `age-keygen --convert` (decision 11).
      Verify `bun test tests/plugin-configs.test.ts` passes.
- [x] 3.4 A new test for the `chezmoi-encryption` deltas: every `encrypted_*.age` file is armored
      and its decoded header holds only `mlkem768x25519` stanzas; the rendered config has an
      `age1pq1` recipient and the `[env]` entry. Verify it fails against main's files and passes
      against the re-encrypted ones.
- [x] 3.5 `README.md` (the Setup prerequisite) and `docs/manual.html` (the key generation row and
      the restore flow), with the update-readme and update-manual skills:
      `age-keygen -pq -o ~/.config/chezmoi/key.txt`, mode 600 required, one identity for every
      Mac. Verify `rg -n 'age-keygen -o' README.md docs/manual.html` finds nothing.
- [ ] 3.6 `gh pr list` again: no open PR touches `*.age` or `.chezmoi.toml.tmpl`. `bun test` and
      `openspec validate brew-update-2026-12-chezmoi-age --strict` pass. Open PR A and merge it
      only once 2.2 is verified.

## 4. After PR A merges, both hosts on age 1.3.2

- [ ] 4.1 Intel: `chezmoi git pull -- --autostash --rebase`, then `chezmoi init` before any other
      chezmoi command (decision 5), then `DOTFILES_BREW_SYNC=no chezmoi apply`. Verify `chezmoi dump-config` shows the `age1pq1` recipient and the `[env]`
      entry, and the checks pass against the baseline.
- [ ] 4.2 Work Mac: `chezmoi git pull -- --autostash --rebase`, `chezmoi init`, then
      `chezmoi apply --no-tty` of the five encrypted targets. Verify as in 4.1.
- [ ] 4.3 Owner: store the classic identity as its own password-manager item, labelled classic, and
      replace the main item with the post-quantum identity alone (decision 7).
- [ ] 4.4 Both hosts: keep only the post-quantum block in `key.txt`, printing nothing. Verify the
      counts read 0 classic and 1 post-quantum, the mode is `-rw-------`, and `chezmoi cat` of each
      encrypted target hashes as in the baseline.

## 5. Intel Mac upgrades

- [ ] 5.1 age: `brew unpin age && brew upgrade --dry-run age` lists only age; otherwise
      `brew pin age`, stop and ask. With 13 GiB free, `brew-upgrade-pinned age`. Verify
      `age --version` prints v1.4.0, `brew list --pinned` lists age, `chezmoi cat <target> >/dev/null`
      writes nothing to stderr for each encrypted target, and the checks pass. With a temporary config
      holding the classic recipient and the `[env]` entry, `echo test | chezmoi --config <tmp>
      encrypt` exits non-zero with "refusing to encrypt to recipients that are not post-quantum".
- [ ] 5.2 chezmoi: `brew upgrade --dry-run chezmoi` lists only chezmoi; with 13 GiB free,
      `brew upgrade chezmoi` (unpinned until PR B, decision 9). Verify `chezmoi --version` prints
      2.74.2, `chezmoi doctor` reports age 1.4.0 as the age command, `chezmoi status` and
      `chezmoi apply --dry-run --verbose --exclude=encrypted` match the baseline, and the checks
      pass.
- [ ] 5.3 If any step of group 5 fails, stop: do not touch the work Mac, and report in the thread
      (rule R4).

## 6. Work Mac upgrades

- [ ] 6.1 age, then chezmoi: each dry-run as its own step, reading "Would upgrade N dependents";
      stop if it lists anything else. Then `brew-upgrade-pinned age` and `brew upgrade chezmoi`
      (bottles), verified as in 5.1 and 5.2; `chezmoi diff` ignores `~/.gitconfig`, the gh-dash
      config and `review-team.md`.
- [ ] 6.2 Verify `brew list --versions chezmoi age` matches the Intel Mac.

## 7. PR B, from a new branch off main

- [ ] 7.1 `run_onchange_install-packages.sh.tmpl`: add `chezmoi` to `BREW_PACKAGES` and to the
      three "CLI tools:" summary lines. `.chezmoitemplates/brew-versions`: a `chezmoi` row and the
      `age` row, set to the versions installed on the Intel Mac. Update the package list in
      `tests/install-script.test.ts` and cover the `brew-version-pins` delta (one `chezmoi` row in
      alphabetical position, pinned when found installed). Verify `bun test` passes.
- [ ] 7.2 `docs/manual.html` and `README.md`, with the update-manual and update-readme skills: the
      `Skip-conflicts` choice where the manual describes chezmoi's apply prompts, and chezmoi as a
      frozen package once the first apply has run. Verify
      `rg -n 'Skip-conflicts' docs/manual.html` finds it.
- [ ] 7.3 `bun test` and `openspec validate brew-update-2026-12-chezmoi-age --strict` pass. Open
      PR B and merge it.

## 8. After PR B merges, both hosts

- [ ] 8.1 Intel: `chezmoi update`; work Mac: the pull plus a path-limited `chezmoi apply --no-tty`
      of the install script. Verify `brew list --pinned` lists chezmoi and age on both hosts and no
      drift warning names either.

## Workflow follow-up

- Archive the change in its own PR, as the earlier groups did, and close agentic-task-3x6d.19.
- The archive PR edits the Purpose of `openspec/specs/chezmoi-encryption/spec.md`, which still says
  "per-host private identity": a delta cannot change it.
