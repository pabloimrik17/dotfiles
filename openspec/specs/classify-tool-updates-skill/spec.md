# Capability: classify-tool-updates-skill

## Purpose

Provide a repo-tooling skill that, when a new tool is added to the dotfiles, classifies it by update mechanism (brew-managed, self-updating, repo-pinned, or manual) and, for manual-class tools, proposes the matching `update-extra` step plus spec delta while delegating documentation to the existing docs skills.

## Requirements

### Requirement: Skill exists as repo tooling

The system SHALL provide a skill named `classify-tool-updates` whose body lives at `.agents/skills/classify-tool-updates/SKILL.md` and is exposed to each agent per the `repo-skill-canonical-layout` capability, whose description triggers auto-invocation when a new tool is added to the dotfiles (install script, zshrc-initialized tool, or new config), or when a tool carrying an `update-extra` step is removed.

#### Scenario: New tool added to install script

- **WHEN** a new tool installation is added to `run_onchange_install-packages.sh.tmpl`
- **THEN** the skill activates and classifies the tool by update mechanism

#### Scenario: Tool with an update-extra step removed

- **WHEN** a tool that has an `update-extra` step in `dot_zshrc.tmpl` is removed from the dotfiles
- **THEN** the skill activates and proposes deleting that step, so no stale update step remains

### Requirement: The classification skill is not deployed by chezmoi

The `classify-tool-updates` skill SHALL live in repo-root dot-directories (repo tooling), which chezmoi never applies to the system.

#### Scenario: Not applied by chezmoi

- **WHEN** `chezmoi apply` runs
- **THEN** nothing under repo-root `.agents/`, `.claude/`, or `.junie/` is deployed to `$HOME`

### Requirement: Four-way update classification

The skill SHALL classify each new tool into exactly one of four classes — brew-managed, self-updating, repo-pinned or manual — and prescribe the matching action.

#### Scenario: Self-updating tool added

- **WHEN** the new tool ships its own updater (e.g. installed via official curl installer that self-updates)
- **THEN** the skill classifies it self-updating and proposes no `update-extra` change

#### Scenario: Pinned tool added

- **WHEN** the new tool is installed at a version pinned in the repo (Renovate-managed or hardcoded tag)
- **THEN** the skill classifies it repo-pinned and points to the pin-bump + `chezmoi apply` path

#### Scenario: Manual tool added

- **WHEN** the new tool is neither brew-managed, self-updating, nor repo-pinned
- **THEN** the skill classifies it manual and proposes its update command as a new `update-extra` step

#### Scenario: The action of each class

- **WHEN** the skill has classified a tool
- **THEN** it prescribes the action of that class:
    - **brew-managed** → read the changelog for the version range and propose any adoption it warrants; the upgrade itself is applied per package (`brew-upgrade-pinned`, then a bump of the package's declared version), never by a bulk `brew upgrade`; the helper restores the pin even if the upgrade fails and returns a non-zero status for a failed upgrade or repin
    - **self-updating** → no action (do not wrap or duplicate the self-updater)
    - **repo-pinned** (Renovate-managed pins, version-pinned installers) → update via pin bump + `chezmoi apply`, never via `update-extra`
    - **manual** (none of the above) → add a step to `update-extra`

### Requirement: A brew-managed tool still gets its changelog reviewed

A brew-managed classification SHALL NOT be treated as an exemption from changelog review. "Covered by an upgrade that skips four months" is not coverage. Where the changelog shows a behavior change, a removed flag, or a new key that interacts with a chezmoi-managed file, that finding is the output of the classification, not a reason to skip it.

#### Scenario: Brew-managed does not skip changelog review

- **WHEN** a brew-managed tool has a newer version available
- **THEN** the skill reviews the changelog for the range and reports any adoption, removal, or
  behavior change that affects a chezmoi-managed file, rather than reporting no action

### Requirement: The brew-managed class prescribes an action

The brew-managed class SHALL prescribe an action. It previously prescribed **no action**, on the stated grounds that `brew upgrade` covers it. That instruction is withdrawn for two reasons. It told readers not to look at brew changelogs at all, which is the mechanical cause of a backlog that reached 26 outdated packages carrying unadopted improvements. And shell history records no bulk upgrade (`brew upgrade` or `bubu`) between 2026-05-01 and 2026-09-08.

#### Scenario: Failed upgrade restores the pin

- **WHEN** an upgrade of a frozen package fails after the package is unpinned
- **THEN** the upgrade command attempts to repin the package and returns a non-zero status

### Requirement: The brew-managed class covers holds and architecture cost

The brew-managed class SHALL also account for two outcomes a bulk upgrade cannot express: a package whose new version is wrong for this repo and must be held back, and a package whose upgrade cost depends on the host architecture.

#### Scenario: A version that should not be adopted is reported as such

- **WHEN** a brew-managed tool's newer version is unsuitable for this repo
- **THEN** the skill proposes a declared hold with a reason and an exit condition, rather than
  treating the upgrade as automatic

### Requirement: A brew-managed classification proposes the version row

Every brew package the repo installs is frozen at a declared version (see `brew-version-pins`), except GUI app casks. When the skill classifies a new formula or font cask as brew-managed, it SHALL propose that package's version row along with it, because the install script reports a frozen package without a row as an error.

#### Scenario: Brew formula added

- **WHEN** the new tool is installed via brew formula or cask
- **THEN** the skill classifies it brew-managed, proposes no `update-extra` change, and, unless the
  tool is a GUI app cask, proposes its version row with the installed version

### Requirement: update-extra maintenance

For a manual-class tool, the skill SHALL propose the exact one-line step addition (label + update command) for the `update-extra` function in `dot_zshrc.tmpl` and SHALL wait for user confirmation before editing. The skill SHALL also propose step removal when a manual-class tool is removed from the dotfiles. Each step add/remove proposal SHALL include the matching spec delta for the `extra-updates-command` capability, so the main spec's step list stays in sync.

#### Scenario: Step proposed and confirmed

- **WHEN** the skill classifies a tool as manual and the user confirms the proposal
- **THEN** the step line is added to the `update-extra` function in `dot_zshrc.tmpl`

#### Scenario: User rejects proposal

- **WHEN** the user rejects the proposed step
- **THEN** `dot_zshrc.tmpl` is not modified

#### Scenario: Manual tool removed

- **WHEN** a tool with an `update-extra` step is removed from the dotfiles
- **THEN** the skill proposes removing its step

### Requirement: Docs delegation

The skill SHALL NOT edit `README.md` or `docs/manual.html` itself; after an `update-extra` change it SHALL point to the existing `update-manual` and `update-readme` skills for documentation follow-up.

#### Scenario: Docs handled by existing skills

- **WHEN** a step is added to `update-extra`
- **THEN** the skill defers documentation updates to `update-manual`/`update-readme` instead of editing docs directly
