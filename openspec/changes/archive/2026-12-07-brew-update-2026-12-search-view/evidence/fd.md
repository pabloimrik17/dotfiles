# fd 10.5.0 → 10.5.2

Sources: releases v10.5.1 and v10.5.2 (sharkdp/fd), `Cargo.toml` at v10.5.2, `Formula/f/fd.rb`.
Read 2026-12-07.

- 10.5.1: bug fixes (`--ignore` and `--no-hidden` after `-u` override only their half, #2192;
  inline case flags with `--and`, #2184; `--format` templates starting with `-`, #2126; size
  constraint overflow, #2196; zsh completion updates; Windows path fixes) and jemalloc restored as
  the default allocator.
- 10.5.2: invalid syntax in the zsh completions fixed (#2216); `--format` writes raw bytes to a
  pipe (#2189).
- `rust-version = "1.90.0"`. Formula: build dependency rust only; no x86_64 macOS bottle.
