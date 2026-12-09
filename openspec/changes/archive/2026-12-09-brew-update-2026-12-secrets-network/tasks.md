# Tasks

Run every brew command through `zsh -ic '…'` (rule R10), with `HOMEBREW_NO_AUTO_UPDATE=1` except in
1.1. On the work Mac, work in a tab you open and close in its Dotfiles Rex session (rule R5); read
output with `rex capture`. Set `DOTFILES_BREW_SYNC=no` on every `chezmoi update`; on the work Mac pull
the source and apply only this group's paths with `chezmoi apply --no-tty <paths>` (Beads memory
work-mac-chezmoi-local-drift). No other apply of the cycle runs at the same time (rule R6). If the
work Mac is unreachable, stop and ask (rule R4). "13 GiB free" means `df -g /System/Volumes/Data`
shows at least 13 available. Every dry run is its own step: read "Would upgrade N dependents" and
stop if it lists anything not named in the step. Steps marked "Owner:" need the owner; ask in the
inbox thread "Brew 2026-12 · Secrets and network" and wait.

## 1. Before anything changes

- [x] 1.1 On both hosts run `brew update && brew outdated`; confirm brew offers 1password-cli 2.43.0,
      wget 1.25.0_2 and, on the work Mac, a python@3.14 patch that depends on openssl@4. If any moved,
      review the new releases as in design.md, including what else could interest us, send anything
      breaking or worth adopting to the thread and wait.
- [x] 1.2 Confirm the work Mac is reachable through Rex (rule R4).
- [x] 1.3 Baseline on each host, saved in the scratchpad: `brew uses --installed openssl@3`,
      `otool -L $(brew --prefix)/bin/wget`, `wget --version | head -1`, `op --version`,
      `brew list --pinned`, `grep -c 'BEGIN CERTIFICATE' $(brew --prefix)/etc/ca-certificates/cert.pem`.
      Work Mac also: `command -v python3 && python3 --version`, `az version`, and
      `jq -r '.runtime_dependencies[].full_name' $(brew --cellar)/eza/*/INSTALL_RECEIPT.json`.
- [x] 1.4 Work Mac: sweep for openssl@3 users outside the Cellar (decision 4): `otool -L` on the
      Mach-O files under `~/.local`, `~/.local/share/mise`, `~/.gem`, `~/.rbenv`, `~/.nvm`,
      `~/.cache`, `~/.cargo`, `~/.bun`, `~/Library/Application Support` (max depth 4) and the
      non-symlinked files of `/opt/homebrew/lib` and `/opt/homebrew/bin`; `rg -uuu -a -l -F 'openssl@3'`
      (binary-inclusive) over the same trees and `/opt/homebrew/lib/pkgconfig`.
      Report every hit in the thread and wait; openssl@3 stays until each one moves.
- [x] 1.5 Work Mac: check the bundle (decision 7). List the certificates of
      `/Library/Keychains/System.keychain` that pass the formula's filters (unexpired,
      `SSL server CA : Yes`, `security verify-cert -p ssl -R offline`), and confirm each SHA-256
      fingerprint is in `/opt/homebrew/etc/ca-certificates/cert.pem`. None missing: nothing to do.
      One installed after ca-certificates: `brew postinstall ca-certificates` and check again. One
      dropped by the key-hash step: stop and ask. Print certificate subjects only in the thread, never
      in the repo.

## 2. Intel Mac

- [x] 2.1 wget: `brew unpin wget && brew upgrade --dry-run wget` lists wget and at most libpsl;
      otherwise `brew pin wget`, stop and ask. With 13 GiB free, `brew pin wget && brew-upgrade-pinned wget`;
      if it fails, check `brew list --pinned` still lists wget. Verify
      `brew list --versions wget` prints 1.25.0_2, `wget --version` shows `+ssl/openssl` and `+psl`,
      `otool -L` names openssl@4 and not openssl@3, `wget -q -O /dev/null https://github.com` exits 0,
      and `brew list --pinned` lists wget.
- [x] 2.2 openssl@3 (decision 1): `brew uses --installed openssl@3` prints nothing, then
      `brew uninstall --dry-run openssl@3` names only openssl@3 and no dependent; then
      `brew uninstall openssl@3`. Run `brew cleanup --prune-prefix --dry-run`, check it lists only
      links into removed kegs, then run it without `--dry-run`. In `$(brew --prefix)/etc/openssl@3`,
      `cmp` each file with its `.dist` or `.default` twin and confirm `certs` and `private` hold only
      `.keepme`; then `rm -rf` it, else stop and ask. Verify `brew list --versions openssl@3` prints
      nothing, `brew missing` and `brew doctor` say nothing about openssl@3, and 2.1's wget check
      still passes. Applied: both Macs keep `etc/openssl@3` (owner; design.md, Apply notes). Prune was
      not run: it listed only unrelated empty directories.
- [x] 2.3 1password-cli: `brew unpin --cask 1password-cli && brew upgrade --cask --dry-run
      1password-cli` lists only it, otherwise `brew pin --cask 1password-cli`, stop and ask; then
      `brew pin --cask 1password-cli && brew-upgrade-pinned 1password-cli`; if it fails, check
      `brew list --pinned` still lists the cask. Verify `op --version`
      prints 2.43.0 and `brew list --pinned` lists the cask. Owner: run `op vault list` and approve it
      in the app.
- [x] 2.4 If any step of group 2 fails, stop: do not touch the work Mac, and report in the thread
      (rule R4).

## 3. Work Mac (bottles)

- [x] 3.1 python@3.14 (decision 2): `brew upgrade --dry-run python@3.14` lists only python@3.14
      (azure-cli is a pinned cask and must not move). Then `brew upgrade python@3.14`. Verify
      `$(brew --prefix)/opt/python@3.14/libexec/bin/python -c 'import ssl; print(ssl.OPENSSL_VERSION)'`
      prints OpenSSL 4, `otool -L` of its `_ssl` module names openssl@4, `az version` works, and
      `command -v python3` and its version match 1.3; report any difference in the thread.
      Applied: 3.14.11 once formulae.brew.sh served it; the dry run also listed sqlite 3.55.0 (owner
      agreed).
- [x] 3.2 wget as in 2.1, without the disk floor (bottle).
- [x] 3.3 openssl@3 as in 2.2, with `/opt/homebrew` paths, and only if 1.4 found nothing or every hit
      has moved. Verify `az version` still works. Applied: `~/.pyenv` removed first (owner);
      `etc/openssl@3` kept as in 2.2.
- [x] 3.4 1password-cli as in 2.3. Owner: run `op vault list`; if it reports no accounts, turn on
      "Data shared by 1Password" for Ghostty under System Settings → Privacy & Security → Files &
      Folders, restart the terminal and retry (decision 6).
- [x] 3.5 Verify `brew list --versions wget` and `brew list --cask --versions 1password-cli` match
      the Intel Mac.

## 4. The PR, from this branch

Use the experiments:writing-comments skill for every comment touched.

- [x] 4.1 `.chezmoitemplates/brew-versions`: the `1password-cli` and `wget` rows take the versions
      installed on the Intel Mac.
- [x] 4.2 `run_onchange_install-packages.sh.tmpl`: `print_op_guidance` gains one line for macOS 27:
      if `op` reports no accounts, turn on "Data shared by 1Password" for the terminal under System
      Settings → Privacy & Security → Files & Folders. `tests/install-script.test.ts` covers the
      new `1password-cli-install` scenario. Verify `bun test` passes.
- [x] 4.3 `README.md` (the `op` row) and `docs/manual.html` (the 1Password CLI note and table), with
      the update-readme and update-manual skills: name the `1password-cli` row instead of `2.41.0`, as
      the linear row does, and add the macOS 27 step to the manual table. Verify
      `rg -n '2\.41\.0' README.md docs/manual.html` finds nothing.
- [x] 4.4 `bun test` and `openspec validate brew-update-2026-12-secrets-network --strict` pass. Open
      the PR and merge it once CI passes and the owner agrees in the thread.

## 5. After the PR merges

- [x] 5.1 Intel: `DOTFILES_BREW_SYNC=no chezmoi update`; work Mac: the source pull plus
      `chezmoi apply --no-tty` of the install script and `~/.local/bin/brew-sync-frozen` only. Verify
      `brew list --pinned --versions` shows wget 1.25.0_2 and 1password-cli 2.43.0 on both hosts and
      no drift warning names either. Applied: the work Mac ran the install script outside chezmoi
      (Beads memory dotfiles-install-script-unattended-run), so `chezmoi status` lists it as pending.

## Workflow follow-up

- Archive the change in its own PR, as the earlier groups did, and close agentic-task-3x6d.21.
