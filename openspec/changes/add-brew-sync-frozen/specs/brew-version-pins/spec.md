# Spec Delta

## ADDED Requirements

### Requirement: A sync upgrades every behind frozen package one at a time

The repo SHALL provide `brew-sync-frozen` on macOS hosts only. It SHALL upgrade every frozen package
that is behind its reference version, formulae and casks alike, one package at a time: unpin, upgrade,
then pin again, even when the upgrade fails or is interrupted. A failed upgrade SHALL NOT stop the
batch, and the command SHALL exit non-zero when any upgrade failed. A package at or above its
reference version SHALL be left untouched.

#### Scenario: A behind formula is upgraded and pinned again

- **WHEN** a frozen formula's installed version is older than its reference version and
  `brew-sync-frozen` runs
- **THEN** it unpins, upgrades and pins that formula, in that order, and `brew list --pinned` lists it

#### Scenario: A behind cask is upgraded as a cask

- **WHEN** a frozen CLI cask or font cask is behind its reference version and `brew-sync-frozen` runs
- **THEN** its unpin, upgrade and pin calls all use `--cask`

#### Scenario: A revision bump counts as behind

- **WHEN** a package's reference version is `1.17.0_1` and its installed version is `1.17.0`
- **THEN** `brew-sync-frozen` upgrades it

#### Scenario: A package at or above its reference version is left alone

- **WHEN** a frozen package's installed version equals or is newer than its reference version
- **THEN** `brew-sync-frozen` makes no unpin, upgrade or pin call for it

#### Scenario: A failed upgrade is pinned again and the batch continues

- **WHEN** two packages are behind and the upgrade of the first one fails
- **THEN** the first is pinned again, the second is unpinned, upgraded and pinned, and the command
  exits non-zero

#### Scenario: An interrupted upgrade is pinned again

- **WHEN** the upgrade of a behind package is interrupted with ^C
- **THEN** the package is pinned again before the command exits

#### Scenario: The command exists only on macOS

- **WHEN** chezmoi applies the repo on a host that is not macOS
- **THEN** `~/.local/bin/brew-sync-frozen` is not installed

### Requirement: A sync upgrades a behind dependency first

Brew refuses to upgrade a formula while a pinned dependency is not at its latest version. When a
behind frozen formula depends on another behind frozen formula, `brew-sync-frozen` SHALL upgrade the
dependency first. If brew cannot list the dependencies, the command SHALL warn and keep row order.

#### Scenario: A behind dependency is upgraded first

- **WHEN** two frozen formulae are behind and the first in row order depends on the second
- **THEN** `brew-sync-frozen` unpins, upgrades and pins the dependency before the formula that needs
  it

#### Scenario: A failed dependency lookup is warned

- **WHEN** two frozen formulae are behind and `brew deps` fails
- **THEN** `brew-sync-frozen` warns that it syncs in row order, and upgrades both in row order

### Requirement: A sync uses the reference versions and holds of the same render

`brew-sync-frozen` SHALL read the same reference versions and declared holds that the install script
renders for the host's machine type, so a work-only row is synced only on a work machine. It SHALL
NOT read them from the raw template, where a machine-type guard breaks a pattern match.

#### Scenario: Work-only rows reach the command only on a work machine

- **WHEN** `brew-sync-frozen` is rendered for machine type `personal` and for `work`
- **THEN** each render holds exactly the version rows and hold names of the install script rendered
  for the same machine type

### Requirement: A sync reports each result and any overshoot

Brew installs only a package's current version, so a sync can land above the reference version.
After each upgrade the command SHALL print the package with its old and new versions. It SHALL warn
when the new version differs from the reference version, and report a package that is still behind
after its upgrade as still behind.

#### Scenario: An overshoot is warned

- **WHEN** a package with reference version `1.1.16` is upgraded from `1.1.15` and lands on `1.1.20`
- **THEN** the command prints `1.1.15 → 1.1.20` and warns that `1.1.20` differs from the reference
  version `1.1.16`

#### Scenario: A package still behind is reported

- **WHEN** an upgrade succeeds but the installed version is still older than the reference version
- **THEN** the command reports the package as still behind

### Requirement: A sync never advances a held package or a package from another source

The command SHALL skip a package that is a declared hold or is in the hold record: the version brew
would install is the one the hold blocks. It SHALL skip a package installed under the same name from
a different source than declared, and print the one-time switch command the freeze prints. Each skip
SHALL be named in the output.

#### Scenario: A declared hold missing from the record is skipped

- **WHEN** a behind package is a declared hold but is not in the hold record, because it was pinned
  by hand before it was declared
- **THEN** `brew-sync-frozen` makes no unpin, upgrade or pin call for it and names it as held

#### Scenario: A recorded hold is skipped

- **WHEN** a behind package is in the hold record
- **THEN** `brew-sync-frozen` makes no unpin, upgrade or pin call for it and names it as held

#### Scenario: A package from another source is skipped with the switch command

- **WHEN** a tap-qualified frozen package is behind and installed under the same name from another
  source
- **THEN** `brew-sync-frozen` makes no upgrade call for it and prints the switch command, which starts
  with `brew unpin`

### Requirement: A sync can be previewed without changing anything

`brew-sync-frozen --list` SHALL print each behind package with its installed version, its reference
version and the version brew would install, and SHALL make no unpin, upgrade or pin call. It SHALL
print nothing for a package that is not behind.

#### Scenario: The preview lists behind packages and changes nothing

- **WHEN** one frozen package is behind and the others are not, and `brew-sync-frozen --list` runs
- **THEN** it prints one line for the behind package with its installed, reference and brew versions,
  and makes no unpin, upgrade or pin call

### Requirement: A sync sees the third-party taps in any shell

The command SHALL run brew with `XDG_CONFIG_HOME` set to `~/.config` when the caller left it unset,
and keep a value the caller set. Brew reads tap trust from there. Without it every third-party tap is
untrusted and `brew outdated` leaves its formulae out, so the preview cannot show the version brew
would install for a tap package.

#### Scenario: A tap formula is found from a shell without XDG_CONFIG_HOME

- **WHEN** `brew-sync-frozen` runs in an environment without `XDG_CONFIG_HOME` and a tap formula is
  behind
- **THEN** every brew call sees `XDG_CONFIG_HOME` set to `~/.config`, and the tap formula is upgraded

#### Scenario: A caller's XDG_CONFIG_HOME is kept

- **WHEN** `brew-sync-frozen` runs with `XDG_CONFIG_HOME` already set
- **THEN** every brew call sees the caller's value

### Requirement: On amd64 a sync stops below a 13 GiB disk floor

On an amd64 macOS host, where every formula upgrade is a source build, the command SHALL check before
each upgrade that the volume holding the brew prefix has at least 13 GiB free. Below that floor it
SHALL stop, attempt none of the remaining packages, warn with the free space and the floor, and exit
non-zero. An arm64 host SHALL NOT be checked.

#### Scenario: The floor blocks the first upgrade

- **WHEN** `brew-sync-frozen` runs on an amd64 host with less than 13 GiB free and a package is behind
- **THEN** it makes no unpin, upgrade or pin call, warns with the free space, and exits non-zero

#### Scenario: The floor stops the batch midway

- **WHEN** two packages are behind on an amd64 host and free space drops below 13 GiB after the first
  upgrade
- **THEN** the first package is upgraded and pinned, the second is not touched, and the command exits
  non-zero

#### Scenario: arm64 skips the floor

- **WHEN** `brew-sync-frozen` runs on an arm64 host with less than 13 GiB free and a package is behind
- **THEN** it upgrades the package

### Requirement: The install script offers the sync once after the freeze pass

After the freeze pass, the install script SHALL list the behind packages as `--list` prints them and
ask once whether to sync them; the prompt SHALL default to no. On amd64 it SHALL first warn that every
upgrade is a source build. On yes it SHALL run `brew-sync-frozen`. It SHALL make no offer when nothing is behind, when an amd64 host
is below the disk floor, or when the command is missing; the last two print a warning.

#### Scenario: A behind package is offered and synced on yes

- **WHEN** the install script runs on a host with a behind frozen package and the person answers yes
- **THEN** the script lists the package, asks once, and the package is upgraded and pinned again

#### Scenario: A declined offer changes nothing

- **WHEN** the person answers no to the offer
- **THEN** no unpin, upgrade or pin call is made for the behind packages

#### Scenario: An empty answer declines

- **WHEN** the offer is shown at a terminal and the person presses Enter without typing anything
- **THEN** the prompt reads `[y/N]` and no unpin, upgrade or pin call is made

#### Scenario: Nothing behind means no prompt

- **WHEN** the install script runs on a host where no frozen package is behind
- **THEN** it prints no offer and asks nothing about a sync

#### Scenario: amd64 warns before asking

- **WHEN** the install script offers a sync on an amd64 host with at least 13 GiB free
- **THEN** it warns that every upgrade there is a source build before the prompt

#### Scenario: amd64 below the floor gets no offer

- **WHEN** the install script runs on an amd64 host with less than 13 GiB free and a behind package
- **THEN** it asks nothing and warns that the sync needs 13 GiB free

### Requirement: Only a person at a terminal can accept the sync

Without a TTY the install script SHALL upgrade nothing. `DOTFILES_BREW_SYNC=no` SHALL skip the offer
without a prompt. `DOTFILES_BREW_SYNC=yes` SHALL accept it without a prompt, only when a TTY is
present; without one it SHALL upgrade nothing and warn. Any other value SHALL be warned about and
treated as unset.

#### Scenario: A run without a TTY upgrades nothing

- **WHEN** the install script runs without a TTY on a host with a behind package
- **THEN** no unpin, upgrade or pin call is made for it

#### Scenario: no skips the offer

- **WHEN** the install script runs with `DOTFILES_BREW_SYNC=no` on a host with a behind package
- **THEN** it asks nothing and makes no upgrade call

#### Scenario: yes accepts at a terminal

- **WHEN** the install script runs with `DOTFILES_BREW_SYNC=yes` and a TTY on a host with a behind
  package
- **THEN** it asks nothing and the package is upgraded and pinned again

#### Scenario: yes without a TTY upgrades nothing

- **WHEN** the install script runs with `DOTFILES_BREW_SYNC=yes` and no TTY on a host with a behind
  package
- **THEN** it makes no upgrade call and warns that the sync needs a terminal

#### Scenario: An unknown value falls back to the prompt

- **WHEN** `DOTFILES_BREW_SYNC` holds a value other than `yes` or `no`
- **THEN** the script warns about the value and asks as if it were unset

### Requirement: A failed sync is a warning in the install script

A failed upgrade or a disk-floor stop during the offered sync SHALL be reported as a warning and SHALL
NOT raise the install script's error count. An error makes the script exit non-zero, and chezmoi
would then re-run it, and offer the sync again, on every apply. `brew-sync-frozen --list` and the
drift warnings keep the lag observable.

#### Scenario: A failed upgrade leaves the error count unchanged

- **WHEN** the person accepts the sync and one upgrade fails
- **THEN** the install script prints a warning naming the sync failure and its error count is
  unchanged

## MODIFIED Requirements

### Requirement: A declared version reports drift and does not enforce it

The script SHALL compare each frozen package's pinned version with its declared version and warn on
each mismatch. The freeze pass SHALL NOT install, upgrade, downgrade or uninstall anything because of
a mismatch; only a sync the person accepts upgrades a behind package (see "The install script offers
the sync once after the freeze pass").
Brew installs only the current version of a formula, so an older declared version is out of reach,
and an upgrade toward a newer declared version can overshoot it. A mismatch is a warning, not an
error: an error makes the script exit non-zero, and chezmoi then re-runs it on every apply.

The comparison SHALL use the full installed version string, including any `_N` revision suffix,
because `brew upgrade` also installs a revision bump. Held packages are compared too.

#### Scenario: Matching version is silent

- **WHEN** a frozen package's pinned version equals its declared version
- **THEN** the script prints nothing about that package's version

#### Scenario: Mismatch is warned and left in place

- **WHEN** a frozen package's pinned version differs from its declared version
- **THEN** the freeze pass prints one warning naming the package, the declared version and the pinned
  version, makes no install, upgrade or uninstall call for it, and leaves the error count unchanged

#### Scenario: A revision bump counts as drift

- **WHEN** a package is declared at `1.18.2` and its pinned keg is `1.18.2_1`
- **THEN** the script warns about the mismatch

#### Scenario: A forgotten version bump surfaces on the next run

- **WHEN** a frozen package is upgraded by hand and its version row is not updated
- **THEN** the next run of the install script warns that the pinned version differs from the
  declared one
