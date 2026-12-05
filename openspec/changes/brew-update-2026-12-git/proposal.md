# Proposal

## Why

Group 3 (Git) of the 2026-12 brew cycle (agentic-task-3x6d). Both Macs run git 2.55.0, which has
six CVEs fixed in 2.56.1, one of them remote code execution on a recursive clone. The rest of the
group falls in step with it. lazygit 0.66 would rewrite its chezmoi-managed config on first start,
and 0.67 would show an update prompt every day. delta 0.20 is needed to keep lazygit's diffs themed.
tuicr 0.29 stops wrapping long lines. On the work Mac, Apple Git 2.54 shadows brew's git, and tuicr
is a `~/.local/bin` copy the freeze never sees.

## What Changes

- Upgrade on both hosts: git 2.55.0 → 2.56.1, git-delta 0.19.2 → 0.23.0, lazygit 0.65.x → 0.67.0,
  tuicr 0.25.0/0.26.0 → 0.30.0. Their dependencies come along: libgit2 1.9.7_3 and llhttp 9.5.0,
  plus pcre2 10.49 and libunistring 1.5. On the Intel Mac, openssl@4 4.1.1 and pkgconf 3.0.11 come
  too. Every one is a source build on the Intel Mac.
- **BREAKING** on the Intel Mac only: llhttp 9.5.0 renames its library. Upgrading it before libgit2
  breaks delta, bat, eza, tuicr and cargo, so the apply upgrades libgit2 first.
- PR 1, before any upgrade, with changes that also work on the current versions:
  - brew's git goes first on PATH;
  - lazygit's `authorColors` moves under `gui.theme`, and lazygit's update reminder is turned off;
  - git's `origin/HEAD` follows the remote (`fetch.followRemoteHEAD = always`);
  - tuicr keeps wrapping lines (`wrap = true`);
  - spec text that no longer matches the tools is corrected;
  - `GLOSSARY.md` gains **Shadowed package**.
- PR 2, after both hosts upgrade:
  - the `BREW_VERSIONS` rows move to the new versions;
  - delta drops to unified view below 140 columns;
  - lazygit renders through delta with flags, so `dot_config/delta/lazygit.gitconfig` goes and the
    lazygit config is no longer a template;
  - tuicr gains `code_context`, `compact_folders` and `ignore_whitespace = "auto"`.
- On the work Mac, tuicr moves from `~/.local/bin` to the pinned brew formula.
- Not adopted: lazygit's `detailed` commit graph, `git add --resolved` in the manual, a pinned tuicr
  skill, and the other new tuicr keys.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `git-config`: `fetch.followRemoteHEAD = always`; delta's side-by-side needs at least 140 columns.
- `zsh-config`: brew's git keg comes before the system git on PATH.
- `lazygit-catppuccin`: `gui.theme.authorColors`, the file is `config.yml`, update reminders off.
- `delta-catppuccin`: lazygit's renderer reads the user's gitconfig with flags instead of a
  standalone file.
- `tuicr-config`: wrap, review aids for large diffs, diff context in the export, a corrected reason
  for disabling the update check.
- `tuicr-skill-install`: the skill now writes untyped comments, not `--type note`.
- `markdown-viewer`, `tuicr-integrations`: their lazygit commands live in `config.yml`.

## Impact

- dotfiles: `dot_zshrc.tmpl`, `dot_gitconfig.tmpl`, `dot_config/lazygit/config.yml.tmpl` (becomes
  `config.yml`), `dot_config/delta/lazygit.gitconfig` (removed), `.chezmoiremove`,
  `dot_config/tuicr/config.toml`, `.chezmoitemplates/brew-versions`, `docs/manual.html`,
  `README.md`, `GLOSSARY.md`.
- Host config: the work Mac loses `~/.local/bin/tuicr`; both hosts lose the deployed
  `~/.config/delta/lazygit.gitconfig`.
- Intel Mac: up to nine source builds, each needing 13 GiB free (5 GiB free on 2026-12-05).
- DATF gains a current `origin/HEAD` for its review-team base detection. monolab, knowledge: no
  impact. agentic-task: agentic-task-3x6d.28 (shadowed-package warning) and a memory for the soname
  rule; groups 6, 9 and 10 got notes.
