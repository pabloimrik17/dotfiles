## MODIFIED Requirements

### Requirement: Core settings

The gitconfig SHALL set `[core]` with:

- `autocrlf = input`
- `excludesfile = ~/.gitignore_global`
- `pager = delta`

The gitconfig SHALL NOT set `core.editor`, so git takes its editor from `GIT_EDITOR`, then `VISUAL`, then `EDITOR`, then its built-in `vi`.

#### Scenario: Git commit without -m flag

- **WHEN** `git commit` is run without a message flag and `GIT_EDITOR` is unset
- **THEN** git opens the editor named by `VISUAL`, else `EDITOR`, and waits for it to return

#### Scenario: No editor in the rendered config

- **WHEN** the rendered gitconfig is inspected
- **THEN** it has no `editor` key in `[core]` and `git config --global core.editor` prints nothing
