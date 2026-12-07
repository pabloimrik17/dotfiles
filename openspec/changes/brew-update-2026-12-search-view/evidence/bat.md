# bat 0.26.1 → 0.27.0

Sources: release v0.27.0 (sharkdp/bat), PRs #4151, #4038, #4127 and #3703, and at the tag
`src/bin/bat/app.rs`, `src/bin/bat/assets.rs`, `src/assets/assets_metadata.rs`,
`src/bin/bat/clap_app.rs`, `Cargo.toml`; `Formula/b/bat.rb`. Read 2026-12-07.

- #4151, `app.rs`: when stdout is not interactive, `--decorations` is not `always` and
  `--force-colorization` is absent, the forced style is an empty component set (plus changes and
  snip under `--diff`). The `-n` and `-b` checks come first and use flags parsed from the command
  line only (`number_from_cli`).
- Checked on 0.26.1: `bat --color=always --style=numbers --line-range=:500 -- f | cat -v` and
  `bat -n --color=always --line-range=:500 -- f | cat -v` print the same numbered lines.
- `assets.rs`: `assets_from_cache_or_binary` calls `ensure_cache_built` (builds only when no
  cache exists and `themes/` or `syntaxes/` hold files), then returns an error when the cache
  metadata is not compatible. `is_compatible_with` requires the same major and minor.
  `--no-custom-assets` skips all of it.
- #4127: bat ran filter commands from the `.git/config` of the repository holding the file, a
  regression of #3703 that never reached a release ("v0.26.1 is not affected").
- #3703: libgit2 replaced by gitoxide. Formula 0.27.0 depends on oniguruma only; libgit2 is still
  used on the Intel Mac by aoe, eza, git-delta, tuicr and rust.
- `--sanitize` defaults to `never`.
- `rust-version = "1.88"`. No x86_64 macOS bottle.
- Hosts: Intel has `Catppuccin Mocha.tmTheme` and a 0.26.1 cache; the work Mac has that file,
  `tokyonight_night.tmTheme` and a cache. `bat --no-custom-assets --list-themes` lists the four
  Catppuccin flavours; `delta --list-syntax-themes` (0.23.0) too.
