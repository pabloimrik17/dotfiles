## REMOVED Requirements

### Requirement: direnv hook with guard

**Reason**: direnv is removed from the setup: no host ever allowed an `.envrc`, and the hook ran `direnv export zsh` at every prompt for nothing.

**Migration**: The hook line leaves `dot_zshrc.tmpl`. Each host uninstalls direnv by hand after the merge. A project that needs per-directory environment variables brings direnv back in its own change.

### Requirement: direnv as brew dependency

**Reason**: direnv leaves `BREW_PACKAGES` and `BREW_VERSIONS`.

**Migration**: The install script releases the recorded pin on its next run ("Removing a package from the freeze releases its pin"); the owner uninstalls direnv and, where only direnv needed it, bash.
