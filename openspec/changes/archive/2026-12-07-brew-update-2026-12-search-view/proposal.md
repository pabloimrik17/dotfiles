# Proposal

## Why

Group 7 (Search and view) of the 2026-12 brew cycle (agentic-task-3x6d). bat 0.27.0 drops the line
numbers of our fzf preview and rejects the theme cache built by 0.26, ripgrep 16.0.0 has no Intel
bottle and its build pulls in ruby, and glow 3.1.0 changes how links render. We also still download
a bat theme that bat has shipped built in since 0.25.

## What Changes

- Upgrade on both hosts, in this order: fd → 10.5.2, glow → 3.1.0, bat → 0.27.0,
  ripgrep → 16.0.0. On the Intel Mac all four build from source.
- **BREAKING** bat 0.27 ignores `--style` when its output is not a terminal. The fzf preview asks
  for line numbers with `-n` instead of `--style=numbers`.
- **BREAKING** bat 0.27 refuses a theme cache built by 0.26. Each host rebuilds it in the same
  command as the upgrade.
- **BREAKING** ripgrep 16 has no x86_64 bottle. The Intel Mac builds asciidoctor, ruby, libyaml and
  libtool for it and uninstalls them afterwards.
- Remove the downloaded Catppuccin Mocha theme for bat: the install script step, the
  `update-extra` download and `bat cache --build`, and the manual instructions. Each host deletes
  the file and the cache it no longer needs.
- glow 3.1 renders links as clickable text without the URL in Ghostty, previews included. Accepted;
  only television's preview goes back to the old rendering if it draws them badly.
- Not adopted: `bat --sanitize=auto` in the `cat` alias, `rg -G`, `RIPGREP_THREADS`,
  `rg --in`, `bat --wrap=word`, `BAT_WIDTH`, glow's `loadRemoteImages`.
- Handed to the group 12 review (agentic-task-3x6d.26): whether glow 3.1, which now shows images,
  replaces mdfried.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `bat-theme`: the theme is bat's built-in one; nothing downloads a theme or builds a cache.
- `extra-updates-command`: the Catppuccin step refreshes three assets and no longer touches bat.
- `markdown-viewer`: the fzf preview of non-Markdown files keeps its line numbers, through `-n`.

## Impact

- dotfiles: `dot_zshrc.tmpl`, `run_onchange_install-packages.sh.tmpl`,
  `.chezmoitemplates/brew-versions`, `docs/manual.html` and `README.md` where they describe the
  theme download.
- Host config: `~/.config/bat/themes/Catppuccin Mocha.tmTheme` and, on the Intel Mac,
  `~/.cache/bat` are deleted. The work Mac keeps its own `tokyonight_night.tmTheme` and a cache.
- Intel Mac: eight source builds (four packages, four build dependencies of ripgrep), each with
  13 GiB free; 20 GiB are free today.
- DATF, monolab, knowledge: no impact. agentic-task: a note on agentic-task-3x6d.26.
