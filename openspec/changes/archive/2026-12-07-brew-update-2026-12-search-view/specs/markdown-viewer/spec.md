## ADDED Requirements

### Requirement: fzf preview of other files keeps line numbers

The `bat` branch of the `FZF_DEFAULT_OPTS` preview SHALL request line numbers with `-n`.
`bat` 0.27 ignores `--style` when its output is not a terminal, as in a preview, and still
honours `-n`.

#### Scenario: Non-Markdown preview keeps line numbers

- **WHEN** a non-Markdown file is focused in an `fzf` picker with `bat` 0.27 or newer installed
- **THEN** the preview shows the file with line numbers
