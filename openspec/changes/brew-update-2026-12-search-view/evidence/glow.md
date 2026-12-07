# glow 3.0.0 → 3.1.0

Sources: release v3.1.0 (charmbracelet/glow), PRs #1015, #1028 and #1029, glamour release v2.1.0,
and at the tag `main.go`, `utils/utils.go`, `utils/graphics.go`, `utils/textsize.go`,
`ui/ui.go`, `ui/pager.go`, `go.mod`; `Formula/g/glow.rb`. Read 2026-12-07.

- Links: `utils.SupportsHyperlinks` reads only the environment. True for `TERM_PROGRAM` in
  iTerm.app, WezTerm, kitty, alacritty, Hyper, ghostty, vscode, Tabby; for `WT_SESSION`,
  `KONSOLE_VERSION`, `VTE_VERSION`; and for `TERM=xterm-kitty`. `executeCLI` then adds
  `glamour.WithHyperlinkMode(HyperlinkModeInline)` without checking that stdout is a terminal;
  the pager path does the same. No flag, config key or variable turns it off.
- Images, direct output: only when `images` is on, the source is Markdown, and neither `pager`
  nor `tui` is set. `DetectImageProtocol` returns none when stdout is not a terminal, then
  trusts the environment (`KITTY_WINDOW_ID`, `TERM` containing ghostty or kitty,
  `GHOSTTY_RESOURCES_DIR`, WezTerm), then queries the terminal with a 150 ms timeout.
- Images, TUI: with `GLOW_IMAGE_PROTOCOL` unset the TUI sends a Kitty graphics query and turns
  on Unicode placeholders only on an OK answer. The UI sources do not mention tmux.
- New settings: `--images`, `--image-max-rows` (20), `images`, `imageMaxRows`,
  `loadRemoteImages` (false), `GLOW_IMAGE_PROTOCOL`, `GLOW_TEXT_SIZING`.
- Text sizing: off when stdout is not a terminal; otherwise a probe on `/dev/tty` (cursor position
  before and after an OSC 66 sequence, 800 ms limit), then Kitty markers in the environment.
- fzf supports OSC 8 in its preview window (fzf `CHANGELOG.md`). Nothing found for television.
- `go 1.27.4` in `go.mod`. Formula: build dependency go only; no x86_64 macOS bottle.
- This shell (Rex): `TERM_PROGRAM=rex`, `TERM=xterm-256color`, no `GHOSTTY_RESOURCES_DIR`.
