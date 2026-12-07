## REMOVED Requirements

### Requirement: Chezmoi-managed TERMINAL.md context file

**Reason**: atuin 18.24.5 stopped loading `TERMINAL.md` and 18.25 removed Atuin AI.

**Migration**: The file leaves the source tree; `.chezmoiremove` deletes `~/.config/atuin/TERMINAL.md` (atuin-config, "Retired AI files are removed from hosts").

### Requirement: TERMINAL.md documents owned-tool keybindings and stack basics

**Reason**: The file is removed.

**Migration**: None.

### Requirement: TERMINAL.md SHALL NOT contain secrets or PII

**Reason**: The file is removed.

**Migration**: None.

### Requirement: TERMINAL.md remains under user-scope, not per-project

**Reason**: The file is removed.

**Migration**: None.
