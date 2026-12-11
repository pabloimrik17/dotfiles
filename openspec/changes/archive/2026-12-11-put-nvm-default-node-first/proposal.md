# Proposal

## Why

A zsh login shell that does not read `~/.zshrc` (`rex run -- claude`, agent-launched sessions) runs `/etc/zprofile`, whose `path_helper` moves the system paths, Homebrew's bin included, ahead of nvm's Node. Homebrew's `node` then wins. On 2026-12-08 a broken Homebrew `node` failed every `node` hook in four agent sessions on the Apple Silicon Mac. The Intel Mac has the same order (`/usr/local/bin` ahead of nvm) and no symptom only because Homebrew's node is not installed there.

Separately, `.zshrc` pre-seeds the highest installed Node, not nvm's `default` alias, so the machine default ignores what nvm is told.

## What Changes

- `~/.zprofile` becomes chezmoi-managed through a `modify_` script that owns one marked block, keeps every other line, and writes the block last.
- The block puts nvm's default Node bin first, once. It resolves the default from `$NVM_DIR/alias/default` without sourcing `nvm.sh`: exact installed version, else alias chain (`lts/*` → `lts/<name>` → version), else highest installed of that major, else highest installed.
- `.zshrc`'s "Pre-seed PATH" block uses the same resolution and the same remove-then-prepend, so interactive and login shells put the same Node first, once.
- The install script pins Node `26.13.1` (`NODE_VERSION`) in place of `nvm install --lts` / `nvm alias default 'lts/*'`. It asks when nvm is missing, the version is not installed, or the `default` alias differs, also on machines that already have Node. It uninstalls nothing.
- No OS, architecture or machine-type condition on the new block.

## Capabilities

### New Capabilities

_(none)_

### Modified Capabilities

- `zsh-config`: new requirements for the managed `~/.zprofile` block, its merge, and the shared default-Node resolution.
- `omz-plugins`: the "Pre-seed PATH" requirement selects nvm's default alias instead of the highest installed version, and removes any earlier copy of the entry.
- `node-env-bootstrap`: pinned Node version and default alias replace the LTS install; the group's pre-scan, prompt and failure handling follow.

## Impact

- New: `modify_dot_zprofile.tmpl`, `.chezmoitemplates/nvm-default-node` (the shared block), a test for the resolution and the merge.
- Changed: `dot_zshrc.tmpl`, `run_onchange_install-packages.sh.tmpl`, `tests/install-script.test.ts`, `.oxfmtignore`, `docs/manual.html`.
- Every login shell runs the block, including each Claude Code Bash tool command, so it must stay fork-free and silent.
- Unchanged: the claude shim and the `claude-node-launch` spec.
- Task: `agentic-task-kud9`. Follow-up: `agentic-task-0zpm` (Renovate for `NODE_VERSION`).
