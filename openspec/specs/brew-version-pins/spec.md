# Capability: brew-version-pins

## Purpose

Freezes every brew package the repo installs at a declared version, and declares which packages are
deliberately held, each with a written reason and exit condition, so pins are reproducible across
hosts instead of being invisible machine-local state. A frozen package behind its reference version
is upgraded only by a sync the person accepts. Also records the platform constraint that governs
upgrade cost per architecture.

## Requirements

### Requirement: Version holds are declared in the repo, not left as local brew state

A package held back because a newer version is wrong for this repo SHALL be declared as a hold. Holds live in the install script. On each run the script SHALL hold every declared package that is installed and SHALL NOT install one that is not, so no host installs or advances a held package. A `brew pin` writes only to `$(brew --prefix)/var/homebrew/pinned/`, which neither git nor chezmoi observes, so a hold made by hand protects only the host it was typed on.

#### Scenario: Declared hold is applied on a host that has none

- **WHEN** the install script runs on a host where a declared package is installed but not held
- **THEN** the script holds it and reports which packages it held

#### Scenario: A declared package that is missing is skipped with a warning

- **WHEN** the install script runs on a host where a declared package is not installed
- **THEN** the script does not install it or count it as pending, holds nothing for it, and prints
  one warning naming the package, its reason and its exit condition

### Requirement: A hold is idempotent and is not the freeze

Applying a hold SHALL be idempotent: re-running on a host where the package is already held SHALL succeed without error. A hold is not the version freeze (see "Every brew package the repo installs is frozen at a declared version"). The freeze pins what the repo installs and installs it when it is absent. A hold stops the package from being installed or advanced at all, so it is kept for packages where the version brew would install is itself the danger.

#### Scenario: Re-running on an already-held host is a no-op

- **WHEN** the install script runs on a host where every declared package is already held
- **THEN** each hold operation exits successfully and the script continues without warning

### Requirement: A declared hold states its reason and its exit condition

A declared hold SHALL carry two things in the source: the reason the package is held, and the condition under which the hold is lifted. A hold without a stated exit condition is indistinguishable from an oversight.

#### Scenario: Every declared hold states its reason and exit condition

- **WHEN** the declared hold list is read
- **THEN** each entry carries both a reason and the condition under which the hold is lifted

### Requirement: Lifting a declaration actually lifts the hold

The script SHALL reconcile holds, not merely apply them: a hold it previously applied that is no longer declared SHALL be released on the next run. A script that only ever adds holds makes removing a declaration do nothing observable — the host stays frozen at a version nobody asked to freeze, with no message — which is the same silent-success shape this capability exists to remove.

#### Scenario: Removing a declaration releases the hold

- **WHEN** a package is removed from the declared hold list and the install script runs again
- **THEN** the script releases that hold and reports which packages it released, and
  `brew list --pinned` no longer lists the package

#### Scenario: An unchanged declaration is not churned

- **WHEN** the install script runs twice with the declared list unchanged
- **THEN** no hold is released, and `brew list --pinned` reports the same set after both runs

### Requirement: The script releases only the holds it applied

Reconciliation requires the script to know which holds are its own, so it SHALL record only the holds it applied and consult that record on the next run, rather than releasing every pin present on the host. A declared package enters the record when that run's `brew pin` succeeds, when it was already in the previous record and is still pinned, or when the freeze record lists it and it is still pinned (the hold adopts the freeze's pin); a hold whose release fails stays recorded.

#### Scenario: Holds the script did not apply are left alone

- **WHEN** a package is pinned on the host by hand and was never declared
- **THEN** the script leaves that pin in place

### Requirement: Packages that are absent or pinned by hand are not recorded as holds

A package that is not installed, or that was already pinned by hand, SHALL NOT be recorded, so lifting its declaration never releases a hand-made pin. A recorded package that is no longer installed SHALL be dropped from the record without calling `brew unpin`, so lifting a declaration never calls `brew unpin` on a package that is absent.

#### Scenario: A declared package already pinned by hand is not claimed

- **WHEN** a package already pinned by hand is declared, the install script runs, and the declaration
  is then removed and the script runs again
- **THEN** the script does not record the package as its hold, and the pin is still in place after
  the second run

#### Scenario: A declared package that is not installed is not recorded

- **WHEN** a declared package is not installed when the install script runs, and the declaration is
  then removed and the script runs again
- **THEN** the script does not record the package, does not call `brew unpin` on it, and reports no
  error

#### Scenario: A recorded hold whose package was uninstalled is dropped

- **WHEN** a package the script recorded is uninstalled, its declaration is then removed, and the
  install script runs again
- **THEN** the script does not call `brew unpin` on it, drops it from the record, and reports no error

### Requirement: The Intel bottle end-of-life is recorded as a dated platform constraint

The repo SHALL record the Intel `x86_64` bottle end-of-life as a dated constraint rather than leaving it implicit in per-package deferral notes. Homebrew stopped producing `x86_64` macOS bottles in September 2026; the notice prints on every `brew upgrade --dry-run` on such a host and directs users to MacPorts.

#### Scenario: Constraint is discoverable with its date

- **WHEN** a reader looks for why formula upgrades are treated as expensive on this architecture
- **THEN** the constraint is stated with its effective date and its architecture scope

### Requirement: The Intel constraint covers every future formula upgrade

The recorded constraint SHALL state that on `amd64` macOS hosts every future formula upgrade is a source build, that the bottles still available are a residual stock built before the cutoff rather than an ongoing guarantee, and that upgrade-cost reasoning written for an `amd64` host does not transfer to `arm64`.

#### Scenario: Deferral reasons are scoped, not stated as universal

- **WHEN** a package upgrade is deferred because it would require a source build
- **THEN** the reason identifies the architecture it applies to, rather than presenting the cost as a
  property of the package

### Requirement: Every brew package the repo installs is frozen at a declared version

The install script SHALL pin every formula, font cask and CLI cask it installs through brew (the freeze). A frozen package that is absent SHALL be installed as before, then pinned in the same run. The freeze never prevents an install. A package declared as a hold SHALL be pinned by its hold, not by the freeze, and SHALL NOT enter the freeze record.

#### Scenario: Installed package is pinned

- **WHEN** the install script runs on a host where a frozen package is installed and not pinned
- **THEN** the script pins it and records it, and `brew list --pinned` lists it

#### Scenario: Installed CLI cask is pinned as a cask

- **WHEN** the install script runs on a host where a CLI cask of the brew packages group is
  installed and not pinned
- **THEN** the script pins it with `brew pin --cask` and records it as a cask

#### Scenario: Absent package is installed, then pinned

- **WHEN** a frozen package is not installed and the user accepts its install group
- **THEN** the script installs it and pins it in the same run

#### Scenario: A declined group leaves nothing to pin

- **WHEN** a frozen package is not installed and the user declines its install group
- **THEN** the script pins nothing for it and reports no warning or error about it

#### Scenario: Re-running with every package pinned is a no-op

- **WHEN** the install script runs on a host where every frozen package is installed, pinned and
  recorded
- **THEN** the script calls `brew pin` for none of them and prints no warning

#### Scenario: A held package is not recorded by the freeze

- **WHEN** a package is both frozen and declared as a hold
- **THEN** the hold pins it, and the freeze record does not list it

### Requirement: What the freeze covers

The freeze SHALL cover the formulae of the brew packages group and the zsh plugin group, the CLI casks of the brew packages group, and the font casks. It SHALL NOT cover GUI app casks: on the reference host all of them are installed outside brew, and a cask with `auto_updates` updates itself despite a pin. It SHALL NOT cover transitive dependencies either, because a pinned dependency blocks every per-package upgrade that needs a newer one.

#### Scenario: GUI casks and dependencies are not pinned

- **WHEN** the install script runs
- **THEN** it pins no GUI app cask and no formula installed only as a dependency

### Requirement: Each frozen package has one declared version

The repo SHALL declare one version for each frozen package, taken from that package's reference host: the Intel personal Mac, or the work Mac for a package declared only for the `work` machine type. A package declared only for one machine type, and its version row, SHALL render only for that machine type, so no render holds a row without its package. The version rows SHALL be ordered alphabetically by package name in every render.

#### Scenario: Work-only rows render only on a work machine

- **WHEN** the install script is rendered for machine type `personal`, or from a config without a
  machine type
- **THEN** it contains neither the work-only frozen packages nor their version rows
- **AND** a render for machine type `work` contains both, and its version rows are still in
  alphabetical order

### Requirement: Frozen packages and version rows match

A frozen package with no version row, and a version row that names no frozen package, SHALL each be reported as an error that names the package. A frozen package without a row SHALL still be pinned.

#### Scenario: Frozen package without a version row

- **WHEN** a frozen package has no version row
- **THEN** the script reports an error naming the package, pins the package, and continues

#### Scenario: Version row without a frozen package

- **WHEN** a version row names a package that no install group declares
- **THEN** the script reports an error naming it and pins nothing for it

### Requirement: A frozen package from another source is still pinned

A package installed under the same name from a different source than the one declared, such as `llmfit` from `homebrew/core` while the tap formula is declared, SHALL still be pinned. The script SHALL warn with the declared source and the one-time switch command, and that command SHALL unpin first, because brew refuses to uninstall a pinned formula.

#### Scenario: Installed from a different source than declared

- **WHEN** a tap-qualified frozen package is installed under the same name from another source
- **THEN** the script pins it and warns with the declared source and a switch command that starts
  with `brew unpin`

### Requirement: A declared version reports drift and does not enforce it

The script SHALL compare each frozen package's pinned version with its declared version and warn on each mismatch. A mismatch is a warning, not an error: an error makes the script exit non-zero, and chezmoi then re-runs it on every apply. The comparison SHALL use the full installed version string, including any `_N` revision suffix, because `brew upgrade` also installs a revision bump. Held packages are compared too.

#### Scenario: Matching version is silent

- **WHEN** a frozen package's pinned version equals its declared version
- **THEN** the script prints nothing about that package's version

#### Scenario: A revision bump counts as drift

- **WHEN** a package is declared at `1.18.2` and its pinned keg is `1.18.2_1`
- **THEN** the script warns about the mismatch

#### Scenario: A forgotten version bump surfaces on the next run

- **WHEN** a frozen package is upgraded by hand and its version row is not updated
- **THEN** the next run of the install script warns that the pinned version differs from the
  declared one

### Requirement: A version mismatch installs nothing

The freeze pass SHALL NOT install, upgrade, downgrade or uninstall anything because of a mismatch; only a sync the person accepts upgrades a behind package (see "The install script offers the sync once after the freeze pass"). Brew installs only the current version of a formula, so an older declared version is out of reach, and an upgrade toward a newer declared version can overshoot it.

#### Scenario: Mismatch is warned and left in place

- **WHEN** a frozen package's pinned version differs from its declared version
- **THEN** the freeze pass prints one warning naming the package, the declared version and the pinned
  version, makes no install, upgrade or uninstall call for it, and leaves the error count unchanged

### Requirement: Removing a package from the freeze releases its pin

The script SHALL release a pin that the freeze applied once that package is no longer frozen. It SHALL track these pins in a record kept separately from the hold record. The record rules match the ones for holds. A release that fails SHALL stay recorded so the next run retries it. The record SHALL keep whether each package is a formula or a cask, so the release unpins the right kind.

#### Scenario: A removed package is unpinned

- **WHEN** a frozen formula or cask is removed from its install group and version table, and the
  install script runs again
- **THEN** the script unpins it, reports the release, and `brew list --pinned` no longer lists it

#### Scenario: A freeze-owned pin becomes a hold before removal

- **WHEN** a package pinned and recorded by the freeze becomes a declared hold
- **THEN** the hold adopts the pin in its own record and the freeze drops its record without
  unpinning; if both declarations are later removed, the hold releases the pin

### Requirement: The freeze record lists only the pins of the freeze

The freeze record SHALL list only pins the freeze applied, or pins it recorded before that are still in place. A pin made by hand SHALL NOT be recorded, so removing a package never releases a hand pin. A recorded package that is no longer installed SHALL be dropped from the record without calling `brew unpin`.

#### Scenario: A hand pin is left alone

- **WHEN** a package was pinned by hand before it became frozen, and is later removed from the
  freeze
- **THEN** the pin is still in place after the next run

#### Scenario: An uninstalled recorded package is dropped

- **WHEN** a package in the freeze record is uninstalled, then removed from the freeze, and the
  install script runs again
- **THEN** the script does not call `brew unpin` for it, drops it from the record, and reports no
  error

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

### Requirement: dolt is frozen as a declared package

`BREW_PACKAGES` SHALL declare `dolt` and `BREW_VERSIONS` SHALL carry its row, on every machine
type. bd serves the shared tracker through the brew `dolt` binary, so an undeclared dolt would move
whenever brew upgrades it as a dependency of `beads`.

#### Scenario: dolt is pinned like any frozen package

- **WHEN** the install script runs on a host where `dolt` is installed and not pinned
- **THEN** the script pins it and records it in the freeze record

#### Scenario: dolt has exactly one version row

- **WHEN** `BREW_VERSIONS` is read for either machine type
- **THEN** it holds exactly one `dolt` row, in alphabetical position

### Requirement: A frozen dolt does not check for newer releases

The interactive shell SHALL export `DOLT_DISABLE_VERSION_CHECKS=true`. A frozen dolt is behind the
newest release by design, and without the variable `dolt version` warns about each newer release,
which it looks up over the network once a week.

#### Scenario: dolt does not announce newer releases

- **WHEN** `dolt version` runs in an interactive shell on a host with a frozen dolt
- **THEN** it prints the installed version and no out-of-date warning

### Requirement: chezmoi is frozen as a declared package

`BREW_PACKAGES` SHALL declare `chezmoi` and `BREW_VERSIONS` SHALL carry its row, on every machine
type. chezmoi runs every apply and decrypts the repo's encrypted files, so an undeclared chezmoi
would move whenever a host upgrades brew packages. The README still installs it by hand before the
first apply; the freeze takes over from there.

#### Scenario: chezmoi is pinned like any frozen package

- **WHEN** the install script runs on a host where `chezmoi` is installed and not pinned
- **THEN** the script pins it and records it in the freeze record

#### Scenario: chezmoi has exactly one version row

- **WHEN** `BREW_VERSIONS` is read for either machine type
- **THEN** it holds exactly one `chezmoi` row, in alphabetical position

#### Scenario: A fresh host keeps the chezmoi the bootstrap installed

- **WHEN** the install script runs on a fresh host where `brew install chezmoi` installed a version newer than its row
- **THEN** the script reports chezmoi as already installed, pins the installed version and reports the drift
- **AND** it neither fails nor downgrades chezmoi

### Requirement: mise is frozen as a declared package

`BREW_PACKAGES` SHALL declare `mise` and `BREW_VERSIONS` SHALL carry its row, on every machine type.
The git hooks run every pinned scanner through mise and CI installs the version of that row, so an
undeclared mise would move whenever a host upgrades brew packages.

#### Scenario: mise is pinned like any frozen package

- **WHEN** the install script runs on a host where `mise` is installed and not pinned
- **THEN** the script pins it and records it in the freeze record

#### Scenario: mise has exactly one version row

- **WHEN** `BREW_VERSIONS` is read for either machine type
- **THEN** it holds exactly one `mise` row, in alphabetical position
