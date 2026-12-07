# ripgrep 15.2.0 → 16.0.0

Sources: release 16.0.0 and `CHANGELOG.md` at the tag (BurntSushi/ripgrep), the 118 commits of
`15.2.0...16.0.0`, `Cargo.toml` at the tag, and `Formula/r/ripgrep.rb` in homebrew-core at HEAD and
at 527895f67 (15.2.0). Read 2026-12-07.

- Formula 16.0.0: bottles for arm64_golden_gate, arm64_tahoe, arm64_sequoia and Linux only.
  15.2.0 also had `sonoma` and `arm64_sonoma`.
- Build dependencies in both formula versions: asciidoctor, pkgconf, rust; runtime: pcre2.
- The install step is `cargo install` with the pcre2 feature, completions from `rg --generate`,
  and `rg --generate man` for the man page. A code search for "asciidoctor" in the ripgrep
  repository returns only `CHANGELOG.md`.
- Missing on the Intel Mac among `brew deps --include-build ripgrep`: asciidoctor, ruby, libyaml,
  libtool.
- `rust-version = "1.96"`.
- Changes that alter results: #2745 (`[...]` excludes the path separator), #3484 (Scheme and Lisp
  types), #3477 and #3527 (gitignore parsing), #3605, #3581, #2552, #3534, #3342 (`-z` only),
  #2958 (control codes in paths), "treat dotfiles ending in a dot as hidden" (#3564), "respect
  linked worktree excludes without requiring Git", "only expand a leading tilde in
  core.excludesFile" (#3592).
- New: `-G/--glob-not` (#3522), `--in`/`--in0` (#273), `--max-bytes` (#3035),
  `RIPGREP_THREADS` (#3317), POSIX classes in bracket expressions (#2962), nushell completions,
  Zed hyperlink alias.
- An index feature was added and reverted inside the range ("index: revert indexing additions").
