# Proposal

## Why

`chezmoi apply` pins frozen packages and warns on drift, but never upgrades them: the
`brew-version-pins` spec makes enforcing a version a non-goal. A host that missed an upgrade stays
behind its reference versions until someone runs `brew-upgrade-pinned` package by package. Today the
work Mac has llmfit 1.1.15 and ticker 5.2.1 behind their rows. Decided 2026-12-04 (grill of
agentic-task-3x6d.3): add a helper that syncs a host, and offer it from `chezmoi update`.

## What Changes

- New executable `~/.local/bin/brew-sync-frozen`, macOS only. It upgrades every behind frozen
  package (formulae, CLI casks and font casks) one at a time: unpin, upgrade, then always pin again.
  It skips held packages, declared or recorded, and packages installed from a different source than
  declared, and names each skip. Brew installs the current version, which may overshoot the
  reference version; the helper reports that.
- `brew-sync-frozen --list` prints each behind package with its installed version, its reference
  version and the version brew would install, and changes nothing.
- The helper sets `XDG_CONFIG_HOME` to `~/.config` when it is unset. Otherwise brew does not trust
  the third-party taps and `brew outdated` leaves their formulae out, so `--list` cannot show the
  version brew would install for them.
- On amd64 the helper requires at least 13 GiB free before each upgrade and stops the batch below
  that floor.
- After `apply_brew_freeze`, the install script lists the behind packages, warns on amd64 that every
  upgrade is a source build, asks once with a prompt that defaults to no (`[y/N]`), then runs the helper. It makes no offer when
  nothing is behind or the disk is below the floor.
    - Without a TTY nothing is upgraded.
    - `DOTFILES_BREW_SYNC=no` skips the offer. `DOTFILES_BREW_SYNC=yes` accepts it without the prompt,
      and only when a TTY is present.
    - A failed upgrade or a floor block is a warning, not an error, so chezmoi does not re-run the
      script on every apply.
- `BREW_VERSIONS` and `BREW_HOLDS` move to chezmoi partials. The install script and the helper both
  render them, so the helper carries the same rows for each machine type.
- Once this lands, the brew cycle epic (agentic-task-3x6d) records that `chezmoi update` runs driven
  through Rex set `DOTFILES_BREW_SYNC=no` unless the group's thread asks for a sync: a sync can jump
  to a version no group has reviewed yet.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `brew-version-pins`: a new requirement for the consented sync of behind frozen packages. The drift
  requirement keeps "report, never enforce" for the freeze pass and points to the sync.

## Impact

- New: `dot_local/bin/executable_brew-sync-frozen.tmpl`, `.chezmoitemplates/brew-versions` and
  `.chezmoitemplates/brew-holds`.
- `run_onchange_install-packages.sh.tmpl`: includes both partials; new sync step after
  `apply_brew_freeze`.
- `.chezmoiignore`: the helper is not installed outside macOS.
- Tests: new `tests/brew-sync-frozen.test.ts`. Every test that renders the install script
  (`brew-freeze`, `brew-holds`, `install-script`, `ibkr-mcp`, `knowledge-base`, `codex-plugins`,
  `claude-swap`) goes through `tests/support/render-template.ts`, which passes `--source`,
  because the partials resolve from the source directory.
- `GLOSSARY.md`: Behind and Sync added, Drift amended (already in this branch).
- `README.md` and `docs/manual.html`.
- Pointers to the rows' old place: the install script's Linux hints and the
  `classify-tool-updates` skill.
- agentic-task-zsdv: a note that `brew-upgrade-pinned` checks only the hold record, not the declared
  holds.
- Hosts: nothing changes until a person accepts the offer or runs the helper.
