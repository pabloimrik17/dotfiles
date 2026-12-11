# Design

## Context

- `/etc/zprofile` runs `path_helper` in every login zsh; `~/.zprofile` runs after it, `~/.zshrc` only in interactive shells.
- Claude Code runs each Bash tool command as a login zsh and then sources its shell snapshot, whose last line exports the `PATH` captured at session start. So `~/.zprofile` runs on every tool command and must stay cheap and silent.
- `~/.zprofile` today holds one installer line per machine (Docker Desktop on the work Mac, JetBrains Toolbox on the personal Mac). chezmoi does not manage it.
- `.zshrc`'s pre-seed uses `ls | sort -V | tail` and prepends without removing.
- Precedents: the git keg block's `path=(dir ${path:#dir})`; `.chezmoitemplates/brew-versions` shared by two templates; `modify_` scripts for AoE and OpenCode.

## Goals / Non-Goals

**Goals:**

- One resolution, one source, used by `~/.zprofile` and `.zshrc`.
- No fork, no output, no global left behind in the block.

**Non-Goals:**

- Reading `.nvmrc` (stays with the omz nvm plugin and the claude shim).
- Changing how Claude Code builds its snapshot.

## Decisions

1. **Shared chezmoi partial** (mine). `.chezmoitemplates/nvm-default-node` holds the whole zsh block: resolution plus remove-then-prepend, inside an anonymous function `() { ... }`, so locals vanish. `dot_zshrc.tmpl` includes it in place of the current block; `modify_dot_zprofile.tmpl` emits it between markers. Alternative: a runtime file sourced from both. Rejected: one more file read per login shell, and a missing file fails silently.
2. **Fork-free resolution** (mine). `NVM_DIR` is defaulted in the block (`.zshrc` has not run in a login shell). Alias files are read with `$(<file)`; versions are listed with a glob such as `$NVM_DIR/versions/node/v<prefix>*(N/nOn)` (numeric, descending). The alias value is never globbed (`lts/*` is a file name), and the chain stops after 10 hops. Major fallback takes the leading number of the last version-like value seen.
3. **Block last in `~/.zprofile`** (mine; in review the human confirmed the goal it serves: without a `.nvmrc`, nvm's default wins over Homebrew's node). The merge drops every marked block, keeps the other lines byte-for-byte, and appends the block. A Homebrew `brew shellenv` line or any installer prepend added later cannot outrank nvm's Node after the next apply. Alternative: keep the block where it is. Rejected: an installer line after it would undo the fix on the arch that broke.
4. **Merge script in POSIX sh** (mine). Like the AoE and OpenCode scripts: buffer stdin to a temp file and write to stdout only after the merge succeeds. Markers: `# >>> dotfiles: nvm default node >>>` / `# <<< dotfiles: nvm default node <<<`. A begin marker without an end marker exits non-zero, so chezmoi leaves the file alone.
5. **Install group counts three items** (mine). NVM, the pinned version's directory, and the `default` alias. The group reports `3/3 installed`; the prompt names the version. After `nvm alias default` it runs `nvm use default`, so later `npm install -g` groups land in the new default. The alias is set only once the version is installed.
6. **Definition decisions** (human, from the grill): the default alias wins over the highest installed version; the fix lives in `~/.zprofile` with the shim kept; a `modify_` script with a managed block; a hand-bumped `NODE_VERSION`; one task.

## Risks / Trade-offs

- **[Snapshot precedence, observed, not verified]** The snapshot is captured after `.zshrc`'s pre-seed, which runs after the shim set a repo's `.nvmrc` Node, so Bash tool commands may already get the default Node over the repo's. This change keeps that precedence: it neither fixes nor worsens it. → Follow-up agentic-task-94cd, not fixed here.
- **[Login-shell cost]** The block runs on every tool command. → Fork-free design; the test asserts no output.
- **[Broken block breaks every new session]** → The merge and the resolution are covered by tests before apply. Rollback: revert the commit and apply; until then, delete the block from `~/.zprofile` by hand.
- **[Stale source]** `~/.local/share/chezmoi` lags this branch. → The machine checks run `chezmoi apply --source` against this worktree or wait for the merge.
- **[Alias set elsewhere]** A later `nvm alias default` by hand is honoured by the shells but flagged as pending by the next install run. → Intended: the pin is the machine default.

## Migration Plan

1. Merge, then `chezmoi update` on each Mac. `~/.zprofile` gains the block after its installer line; `.zshrc` changes.
2. The install script runs (its content changed) and asks once: install `26.13.1` if needed and set it as `default` (the personal Mac's alias is `24.18.0` today).
3. Open a new login shell; run the reproduction and `rex run -- claude` checks.
