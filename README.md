[![chezmoi](https://img.shields.io/badge/chezmoi-managed-blue?style=for-the-badge&logo=chezmoi)](https://www.chezmoi.io/)
[![macOS](https://img.shields.io/badge/macOS-supported-000000?style=for-the-badge&logo=apple&logoColor=white)](https://www.apple.com/macos/)
[![Linux](https://img.shields.io/badge/Linux-supported-FCC624?style=for-the-badge&logo=linux&logoColor=black)](https://www.linux.org/)
[![Zsh](https://img.shields.io/badge/Zsh-shell-428850?style=for-the-badge&logo=zsh&logoColor=white)](https://www.zsh.org/)
[![Catppuccin Mocha](https://img.shields.io/badge/Catppuccin-Mocha-cba6f7?style=for-the-badge&logo=catppuccin&logoColor=white)](https://catppuccin.com/)
[![Starship](https://img.shields.io/badge/Starship-prompt-DD0B78?style=for-the-badge&logo=starship&logoColor=white)](https://starship.rs/)
[![Ghostty](https://img.shields.io/badge/Ghostty-terminal-1C1E26?style=for-the-badge)](https://ghostty.org/)

<p align="center">
  <img src="assets/terminal-overview.png" alt="Terminal overview" width="800">
</p>

<p align="center">
  <img src="assets/gh-dash-overview.png" alt="gh-dash GitHub dashboard" width="800">
</p>

<p align="center">
  <img src="assets/tickrs-overview.png" alt="tickrs real-time stock ticker" width="800">
</p>

<p align="center">
  <img src="assets/tuicr-overview.png" alt="tuicr code review TUI" width="800">
</p>

chezmoi-managed dotfiles for macOS (primary) with Linux support. Built around Ghostty, Starship, zsh with Oh-My-Zsh, modern CLI replacements (`eza`, `bat`, `zoxide`, `fzf`), and AI tooling like Claude Code, Codex, OpenCode, and Agent of Empires. Everything themed with Catppuccin Mocha, with sensitive configs (like trading positions) encrypted at rest via `age`.

## What's Included

| Category       | Tool                                                                            | Description                                                                                                |
| -------------- | ------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| **Terminal**   | [Ghostty](https://ghostty.org/)                                                 | GPU-accelerated terminal with Catppuccin Mocha theme                                                       |
| **Terminal**   | [tmux](https://github.com/tmux/tmux)                                            | Terminal multiplexer for session management                                                                |
| **Shell**      | [Zsh](https://www.zsh.org/) + [Oh-My-Zsh](https://ohmyz.sh/)                    | Shell framework with 27+ plugins (git, docker, fzf, nvm, bun…)                                             |
| **Shell**      | [Starship](https://starship.rs/)                                                | Fast cross-shell prompt with Catppuccin palette                                                            |
| **Shell**      | [zsh-autosuggestions](https://github.com/zsh-users/zsh-autosuggestions)         | Fish-like command suggestions                                                                              |
| **Shell**      | [zsh-syntax-highlighting](https://github.com/zsh-users/zsh-syntax-highlighting) | Real-time syntax validation                                                                                |
| **CLI Tools**  | [eza](https://eza.rocks/)                                                       | Modern `ls` with icons, colors, git integration                                                            |
| **CLI Tools**  | [bat](https://github.com/sharkdp/bat)                                           | Modern `cat` with syntax highlighting                                                                      |
| **CLI Tools**  | [zoxide](https://github.com/ajeetdsouza/zoxide)                                 | Smart `cd` that learns your directories                                                                    |
| **CLI Tools**  | [fzf](https://github.com/junegunn/fzf)                                          | Fuzzy finder for files, history, and previews                                                              |
| **CLI Tools**  | [fd](https://github.com/sharkdp/fd)                                             | Fast `find` alternative                                                                                    |
| **CLI Tools**  | [ripgrep](https://github.com/BurntSushi/ripgrep)                                | Fast recursive grep                                                                                        |
| **CLI Tools**  | [atuin](https://atuin.sh/)                                                      | Modern shell history search                                                                                |
| **CLI Tools**  | [tickrs](https://github.com/tarkah/tickrs)                                      | Real-time stock ticker TUI with curated watchlist                                                          |
| **CLI Tools**  | [ticker](https://github.com/achannarasappa/ticker)                              | Terminal stock tracker with cost-basis positions and sector groups                                         |
| **CLI Tools**  | [age](https://age-encryption.org/)                                              | Modern encryption tool backing the chezmoi-managed secrets workflow                                        |
| **CLI Tools**  | [mole](https://github.com/tw93/mole)                                            | Deep clean and optimize your Mac — caches, logs, app remnants, `node_modules` (macOS only)                 |
| **CLI Tools**  | [glow](https://github.com/charmbracelet/glow)                                   | Terminal Markdown viewer — TUI browse + CLI render                                                         |
| **CLI Tools**  | [mdfried](https://github.com/benjajaja/mdfried)                                 | Markdown viewer with inline images, mermaid diagrams, and Big Headers (graphics terminal)                  |
| **CLI Tools**  | [pnpm](https://pnpm.io/)                                                        | Standalone install, independent of the active Node; `packageManager` still picks each project's pnpm       |
| **CLI Tools**  | [fallow](https://fallow.tools/)                                                 | Codebase intelligence for TS/JS — dead code, duplication, complexity (CLI + MCP + skill)                   |
| **CLI Tools**  | [agent-device](https://github.com/callstack/agent-device)                       | Lets agents drive the iOS Simulator and Android emulator; pinned by Renovate, skill only (no MCP)          |
| **CLI Tools**  | [llmfit](https://github.com/AlexsJones/llmfit)                                  | Right-sizes LLM models to the machine's RAM, CPU, and GPU before you pull the weights                      |
| **CLI Tools**  | [linear](https://github.com/schpet/linear-cli)                                  | Linear issues from the terminal — used by the autonomous label triage; frozen at the verified version      |
| **CLI Tools**  | [gws](https://github.com/googleworkspace/cli)                                   | Read-only Sheets input for stonks; `googleworkspace-cli` frozen at `0.22.5`                                |
| **CLI Tools**  | [mise](https://mise.jdx.dev/)                                                   | Runs the pinned scanners and linters of the git hooks; frozen at its `BREW_VERSIONS` row                   |
| **CLI Tools**  | [op](https://developer.1password.com/docs/cli)                                  | 1Password CLI, signed in through the desktop app; `1password-cli` cask frozen at its `BREW_VERSIONS` row   |
| **Git**        | [git-delta](https://github.com/dandavison/delta)                                | Syntax-highlighted diff viewer                                                                             |
| **Git**        | [lazygit](https://github.com/jesseduffield/lazygit)                             | TUI for git operations                                                                                     |
| **Git**        | [GitHub CLI](https://cli.github.com/)                                           | GitHub from the terminal                                                                                   |
| **Git**        | [gh-dash](https://github.com/dlvhdr/gh-dash)                                    | GitHub dashboard TUI with Catppuccin Mocha theme                                                           |
| **Git**        | [gh-enhance](https://github.com/dlvhdr/gh-enhance)                              | GitHub Actions TUI for workflow runs                                                                       |
| **Git**        | [gh-stack](https://github.com/github/gh-stack)                                  | Stacked pull requests from the terminal (`gs`)                                                             |
| **Git**        | [tuicr](https://tuicr.dev/)                                                     | Code review TUI with vim keybindings — PR and working-tree review (CLI + agent skill)                      |
| **Git**        | [Worktrunk](https://github.com/max-sixty/worktrunk)                             | Git worktree manager for parallel AI agent workflows                                                       |
| **AI Tooling** | [Claude Code](https://code.claude.com/)                                         | AI coding assistant CLI with plugins                                                                       |
| **AI Tooling** | [claude-swap](https://github.com/realiti4/claude-swap)                          | Pinned macOS account and quota manager for Claude Code                                                     |
| **AI Tooling** | [Codex](https://developers.openai.com/codex/cli/)                               | OpenAI coding-agent CLI installed through its standalone installer                                         |
| **AI Tooling** | [OpenCode](https://github.com/anomalyco/opencode)                               | AI code editor                                                                                             |
| **AI Tooling** | [Junie](https://junie.jetbrains.com/)                                           | JetBrains coding agent installed separately; Linear is preconfigured, but OAuth is not currently supported |
| **AI Tooling** | [Agent of Empires](https://github.com/njbrake/agent-of-empires)                 | tmux-native TUI for managing parallel AI agent sessions (`aoe`)                                            |
| **AI Tooling** | [Plannotator](https://plannotator.ai/)                                          | Local plan/code reviews and an async Inbox for agent questions and files                                   |
| **AI Tooling** | [CodeRabbit](https://www.coderabbit.ai/)                                        | AI code review CLI                                                                                         |
| **AI Tooling** | [Greptile CLI](https://www.greptile.com/)                                       | AI code review CLI for committed branch changes; sign in with `greptile login`                             |
| **AI Tooling** | [OpenUsage](https://www.openusage.ai/)                                          | AI usage tracker for Claude Code, Codex, Cursor and more (app + CLI)                                       |
| **Mobile**     | [Android Studio](https://developer.android.com/studio)                          | Android IDE, SDK and emulator; the zshrc sets `ANDROID_HOME`, SDK `PATH` and `JAVA_HOME` (macOS)           |
| **Network**    | [Tailscale](https://tailscale.com/)                                             | Mesh VPN (WireGuard-based) for secure device-to-device networking                                          |
| **Knowledge**  | [Obsidian](https://obsidian.md/)                                                | Knowledge base editor with its official CLI and agent skills; vault at `~/WebstormProjects/knowledge`      |

## MCP Servers

The install script registers 17 user-scope Claude Code MCP servers on a personal machine and 18 on a work machine (which adds `granola`) in runtime-owned `~/.claude.json`. Similarly named OpenCode servers are declared separately in repo-local `opencode.json` or the managed user configuration; Claude Code's list is not automatically shared with OpenCode, Codex, or Junie. Stdio servers run pinned versions managed by Renovate (fallow tracks the global npm install instead). PostHog (`posthog@claude-plugins-official`) and Sentry (`sentry-mcp@sentry-mcp`) are plugin-provided in Claude Code and separate remote entries in the OpenCode config, so neither is part of that count.

Claude Code, OpenCode, and Codex support Linear through its official read-write endpoint, `https://mcp.linear.app/mcp`, while keeping registration and OAuth state client-specific. Junie is configured for the same endpoint, but its current OAuth token exchange is not compatible with Linear:

| Client      | Registration / configuration                                                                           | Authentication / status                                                                                                     | Ownership                                                                    |
| ----------- | ------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| Claude Code | Installer runs `claude mcp add --scope user --transport http linear https://mcp.linear.app/mcp`        | `claude mcp login linear` or `/mcp`; `claude mcp get linear`                                                                | Runtime-owned `~/.claude.json`; OAuth remains Claude Code-owned              |
| OpenCode    | `chezmoi apply` manages a native remote `mcp.servers.linear` entry                                     | `opencode mcp auth linear`; `opencode mcp list`                                                                             | OAuth remains in OpenCode's native credential store outside the repository   |
| Codex       | Installer narrowly reconciles `linear` through `codex mcp add linear --url https://mcp.linear.app/mcp` | `codex mcp login linear`; `codex mcp list --json`                                                                           | Codex owns `~/.codex/config.toml` and its OAuth state                        |
| Junie       | `chezmoi apply` merges `mcpServers.linear` into `~/.junie/mcp/mcp.json`                                | **Not currently supported** — `/mcp` authorization fails during Linear's OAuth token exchange; revisit after a Junie update | The managed entry is credential-free; unrelated MCP entries remain untouched |

The [interactive manual](docs/manual.html) contains the complete acceptance flow for the three supported clients—list Linear projects, find `dotfiles`, create a uniquely titled disposable issue, record its identifier, and close or cancel only that issue—plus the safe Junie revalidation procedure.

| Server                                                               | Transport | Description                                               | Auth / Setup                                                            |
| -------------------------------------------------------------------- | --------- | --------------------------------------------------------- | ----------------------------------------------------------------------- |
| eslint                                                               | stdio     | Lint files on demand                                      | —                                                                       |
| context7                                                             | stdio     | Fetch up-to-date library docs                             | —                                                                       |
| knip                                                                 | stdio     | Detect unused code/exports                                | —                                                                       |
| memory                                                               | stdio     | Persistent knowledge graph across sessions                | —                                                                       |
| playwright                                                           | stdio     | Browser automation and testing                            | —                                                                       |
| chrome-devtools                                                      | stdio     | Inspect/control browser sessions                          | —                                                                       |
| expect                                                               | stdio     | Visual testing and accessibility audits                   | —                                                                       |
| fallow                                                               | stdio     | Codebase intelligence: dead code, dupes                   | Runs the global `fallow-mcp` binary (npm)                               |
| gh_grep                                                              | http      | Search across GitHub repos                                | —                                                                       |
| [deepwiki](https://docs.devin.ai/work-with-devin/deepwiki-mcp)       | http      | Explore repository architecture and internal flows        | Already-indexed public GitHub repositories only                         |
| atlassian                                                            | http      | Jira & Confluence integration                             | OAuth on first use                                                      |
| figma                                                                | http      | Figma design context (Dev Mode)                           | OAuth on first use                                                      |
| linear                                                               | http      | Linear issues & projects                                  | Per-client native OAuth; see the client matrix above                    |
| notion                                                               | http      | Notion pages & databases                                  | OAuth on first use                                                      |
| storybook                                                            | http      | Local Storybook component context                         | Needs `@storybook/addon-mcp` in each project + `storybook dev` on :6006 |
| jetbrains                                                            | http      | JetBrains IDE context & actions on :64542                 | Needs Settings → Tools → MCP Server enabled in the IDE + IDE running    |
| [ibkr](https://www.ibkrguides.com/releasenotes/connector-v1.1.5.htm) | http      | Positions and orders for `stonks`; order placement denied | Claude Code only; OAuth on first use through `/mcp`                     |
| [granola](https://www.granola.ai/)                                   | http      | Granola meeting notes (`https://mcp.granola.ai/mcp`)      | Work only, Claude Code only; OAuth on first use through `/mcp`          |
| posthog                                                              | http      | Product analytics, feature flags, errors                  | Plugin-provided (Claude Code) + OpenCode remote — OAuth on first use    |
| sentry                                                               | http      | Issues, traces, and Seer root-cause runs                  | Plugin-provided (Claude Code) + OpenCode remote — OAuth on first use    |

DeepWiki uses the same user-scope endpoint in Claude Code, Codex, OpenCode, and Junie. Use Context7 for published API/configuration documentation, DeepWiki for architecture discovery on an already-indexed public repository, and `gh_grep` or direct source for exact paths and revision-sensitive evidence. The public entry cannot access private repositories or select a branch, tag, or commit; if a public repository is missing, visit `https://deepwiki.com/<owner>/<repo>` to request indexing.

## Setup

**Prerequisite:** [Homebrew](https://brew.sh/) installed, and the age identity at
`~/.config/chezmoi/key.txt` with mode `600`.

> [!IMPORTANT]
> One age identity decrypts the encrypted source files on every Mac.
>
> - **First Mac only:** run `brew install age`, then
>   `mkdir -p ~/.config/chezmoi && age-keygen -pq -o ~/.config/chezmoi/key.txt && chmod 600 ~/.config/chezmoi/key.txt`,
>   save the complete file to the password manager **immediately**, and commit its `age1pq1…`
>   recipient (`age-keygen -y ~/.config/chezmoi/key.txt`) to `.chezmoi.toml.tmpl`.
> - **Every new Mac:** restore the file from the password manager to `~/.config/chezmoi/key.txt`
>   and `chmod 600` it before the first apply. Mode 600 is required, not advised: the
>   first apply runs before `age` is installed, so chezmoi decrypts with its built-in age, which
>   refuses an identity readable by group or others.
> - Losing the identity without a backup makes every committed `.age` file unrecoverable.

1. Install [chezmoi](https://www.chezmoi.io/install/):

    ```sh
    brew install chezmoi
    ```

    Only this first install is by hand. The first apply's install script then freezes chezmoi like
    any declared package: it pins the installed version and warns when it differs from its
    `BREW_VERSIONS` row, without downgrading it.

2. Initialize the source:

    ```sh
    chezmoi init pabloimrik17/dotfiles
    ```

    Initialization prompts once for name, email, and a required `personal` or `work` machine type;
    the role has no default and is reused on later runs. A `work` machine adds its own packages
    (act, awsesh, bkt, cocoapods, commitizen, mongosh, watchman, azure-cli, claws, zulu@17,
    LibreOffice, Granola (work only)) and twg through Atlassian's installer. In Granola, turn on
    the model-training opt-out and the automatic consent message, and connect only the calendar.

3. Apply the dotfiles:

    ```sh
    chezmoi apply
    ```

    `chezmoi apply` triggers the interactive package installer. On macOS it may also offer the
    re-runnable `~/.local/bin/claude-swap-setup` account guide when role-specific enrollment is
    incomplete. claude-swap credentials and runtime state remain Keychain/application-owned, and
    the setup run that completes the role's required accounts turns auto-switch on after the
    dry-run; see [Section 11 of the manual](docs/manual.html#claude) for the complete account,
    rotation, pause, and recovery workflow.

    Run `gh auth login` first: the installer clones the private `pabloimrik17/knowledge` repo to
    `~/WebstormProjects/knowledge` (never pulled; Obsidian Git owns sync). Then turn on the Obsidian
    CLI in Obsidian under Settings → General → Command line interface.

4. Open the Plannotator Inbox:

    ```sh
    plannotator inbox --background
    PLANNOTATOR_INBOX_CONNECT=0 plannotator inbox
    ```

    Enable the OpenCode Inbox tool in Inbox Settings once per machine; this preference stays
    application-owned. OpenCode configuration targets v2; its theme and scrolling merge into private `cli.json`
    while other CLI preferences remain runtime-owned. Start a new agent session after setup. Follow the [Inbox workflow](docs/manual.html#plannotator-inbox)
    for instruction-note consent and a real reply check. Installation reuses an Inbox-capable CLI
    from PATH or `~/.local/bin`; missing/old releases use the official non-interactive installer.
    Plannotator keeps its existing manual update classification and single `update-extra` step.

On macOS, finish mobile device automation by hand: open Android Studio once and complete its
first-run wizard, create an AVD in Device Manager (or `$ANDROID_HOME/cmdline-tools/latest/bin/avdmanager create avd -n <name> -k "system-images;android-<api>;google_apis;arm64-v8a"`, after installing that image and "Android SDK Command-line Tools (latest)" in SDK Manager; Intel Macs use `x86_64` instead of `arm64-v8a`), and if the installer
warned about Xcode, first install Xcode from the App Store, then run
`sudo xcode-select -s /Applications/Xcode.app/Contents/Developer` (the path of the installed Xcode bundle) and
`sudo xcodebuild -runFirstLaunch`. Then run `agent-device doctor`. Note: agent-device needs Node 22.12+. The installer sets the Node pinned as `NODE_VERSION` in `run_onchange_install-packages.sh.tmpl` as nvm's default, then installs agent-device into it. If `node -v` is older, re-run the installer from the chezmoi source directory (`chezmoi cd`) with `bash <(chezmoi execute-template < run_onchange_install-packages.sh.tmpl)`, because `chezmoi apply` skips an unchanged script; accept the Node prompt, then open a new terminal (or run `nvm use default`) and check `node -v` again. If agent-device is still missing there, install the version this repo pins (`AGENT_DEVICE_SPEC` in `run_onchange_install-packages.sh.tmpl`) with `npm install -g agent-device@<version>`, then run `agent-device doctor`.

## Daily Workflows

### Pulling Latest Changes

**Quick** — pull and apply in one step:

```sh
chezmoi update
```

**Preview first** — review changes before applying:

```sh
chezmoi git pull -- --autostash --rebase
chezmoi diff
chezmoi apply
```

### Making & Pushing Changes

**Edit a source file directly:**

```sh
chezmoi edit ~/.zshrc
```

**Sync changes from a modified target file:**

```sh
# Non-template files
chezmoi re-add

# Template files (.tmpl) — re-add doesn't support templates
chezmoi add <file>
```

`gws` uses the `googleworkspace-cli|0.22.5` row of `BREW_VERSIONS`. A fresh install after a newer formula release produces a drift warning. Before upgrading, run the consumer check beside `BREW_PACKAGES` on the candidate, then `brew-upgrade-pinned googleworkspace-cli` and bump the row.

Google setup is one-time-ever: create your own Cloud project with the Sheets API enabled, complete OAuth branding with an app name, support email, public homepage and privacy-policy URL, set the External consent screen **In production** (Testing refresh tokens expire after 7 days), and create a **Desktop app** OAuth client. Encrypt its JSON as `dot_config/private_gws/encrypted_private_client_secret.json.age`; `chezmoi apply` deploys `~/.config/gws/client_secret.json` with mode `600`. On each machine, only `gws auth login --scopes https://www.googleapis.com/auth/spreadsheets.readonly` remains. Credentials stay encrypted with the key in the macOS Keychain; never commit tokens.

**Edit an encrypted file** (e.g. `~/.ticker.yaml`):

```sh
# Edit the plaintext on disk
$EDITOR ~/.ticker.yaml

# Re-encrypt the source-tree artifact
chezmoi re-add --encrypt ~/.ticker.yaml
```

The Google OAuth client file uses the same encrypted-file flow as `~/.ticker.yaml`:

```sh
chezmoi edit ~/.config/gws/client_secret.json
```

**Add or rotate a shell secret** (API keys exported to every interactive zsh):

```sh
# Opens the decrypted ~/.config/zsh/secrets.zsh and re-encrypts when the editor exits
chezmoi edit ~/.config/zsh/secrets.zsh
```

The file holds only `export NAME=value` lines and deploys with mode `600`. After rotating a key,
commit the `.age` file and run `chezmoi update` on every machine.

**Edit a plugin configuration:**

```sh
# Opens the decrypted file and re-encrypts when the editor exits
chezmoi edit ~/.config/autonomous/config.json
chezmoi edit ~/.config/stonks/config.json
```

Plugin configurations are always encrypted, even when they hold no secret, and deploy with mode
`600`. Each plugin's `config.example.json` defines the format. An invalid file is reported by the
plugin when it loads, not by `chezmoi apply`. Commit the `.age` file and run `chezmoi update` on
every machine.

**Commit and push:**

```sh
chezmoi git add .
chezmoi git -- commit -m "your message"
chezmoi git push
```

### Updating Tools

```sh
bubo                  # brew: check what is outdated
brew-upgrade-pinned <pkg>  # after reading its changelog; repins even if upgrade fails
# Bump <pkg>'s row in .chezmoitemplates/brew-versions
brewsp                # list frozen and held packages
brew-sync-frozen      # catch this host up to its rows (--list previews)
update-extra          # the rest: gh extensions, omz plugins, skills (+ Claude link cleanup), plannotator, themes, tv channels, fallow CLI
```

Brew packages are upgraded **per package**, not in bulk: a changelog can carry a behaviour change, a removed flag, or a new key that lands in a chezmoi-managed file — see the `classify-tool-updates` skill. The install script freezes every declared formula, CLI cask and font cask at a pinned version and warns when a host differs from its `BREW_VERSIONS` row. If brew refuses because a pinned dependency is outdated (`aoe` needs `tmux`), upgrade that dependency first with `brew-upgrade-pinned`. A version that is wrong for this repo can also be held with a reason and exit condition; an installed held package is pinned, a missing one is not installed, and `brew-upgrade-pinned` refuses any hold the install script has recorded. The freeze and holds are declared in `.chezmoitemplates/brew-versions` and `.chezmoitemplates/brew-holds`, which the install script renders, so they apply on both machines when its rendered content changes. After the freeze, the script offers once (`[y/N]`) to sync a host whose packages are behind their rows; `DOTFILES_BREW_SYNC=no` skips the offer and `DOTFILES_BREW_SYNC=yes` accepts it at a terminal. A sync can overshoot a row, because brew installs only the current version.

Self-updating tools (Claude Code, Codex, OpenCode, CodeRabbit, Greptile CLI, pnpm) use their own update paths. On work machines, `twg upgrade` installs new twg versions; its upkeep helper only reports them.
Run `pnpm self-update` outside any project: inside one it only bumps that project's
`packageManager` pin. Repo-pinned tools such as claude-swap update through a reviewed pin change
followed by `chezmoi apply`, never through `update-extra`.

## Working on This Repository

Run `bun install` once in the source directory; it sets up the git hooks. Every commit and every push also needs [mise](https://mise.jdx.dev/), version 2026.11.15 or newer. The install script installs it and freezes it like any declared package: it pins the installed version and warns when it differs from its `BREW_VERSIONS` row, without downgrading it. To have it before the first apply:

```sh
brew install mise
```

Without mise, the pre-commit and pre-push hooks stop with the install hint.

`mise.toml` pins gitleaks, osv-scanner, zizmor, actionlint and shellcheck to exact versions, and `mise.lock` holds their download URLs and checksums for Linux x64, macOS ARM64 and macOS x64. Bun stays pinned in `.bun-version`. The hooks check every lock platform with `mise lock --check`, run `mise install` in locked mode and resolve Gitleaks with `mise which gitleaks`. An installation or lookup failure blocks the commit or push. CI installs all pinned tools and caches only downloads keyed by OS, architecture and the hash of `mise.lock`. If you have turned mise's auto-install off, run `mise install` before you scan by hand; otherwise `mise x` runs whichever copy of the tool is on your PATH.

### Secret scan

The Secret scan fails a change when the change, or the history it builds on, adds text that matches a credential pattern. It runs the pinned gitleaks with its default rules in three places, and each one blocks:

- The pre-commit hook scans the staged changes, after lint-staged.
- The pre-push hook scans the commits no remote has yet, on every push.
- CI scans the full history in the required `main` check, on every pull request and every push to `main`.

The Secret scan does not read a merge commit with three or more parents: git prints no added lines for it, so a credential added only in that merge is not found.

To scan by hand:

```sh
mise lock --check && mise install && gitleaks_bin="$(mise which gitleaks)" &&
    "$gitleaks_bin" git --redact -v --no-banner --ignore-gitleaks-allow --log-opts="--remerge-diff HEAD"
```

Each finding names the rule, the file and the line, and when it is in a commit, the commit and a fingerprint; the matched text is redacted. Open the file at that line and decide which of the two it is:

- A **False positive** is text that is not a credential and never was: an example value from documentation, a hash, an identifier that only looks like a key.
- A real credential is anything that gives access or once gave it, including one that has expired or belongs to a test account. If you cannot tell, treat it as real.

To record a False positive, add one `[[allowlists]]` entry to `.gitleaks.toml`, scoped to the one rule that matched:

```toml
[[allowlists]]
description = "False positive: <why the matched text is not a credential>"
targetRules = ["<the one rule that matched>"]
regexes = ['''<regex on the captured value>''']
```

gitleaks tests the regex against the value the rule captured, not against the whole match, so the entry still holds after the text moves. To anchor the regex on the text around the value, such as a field name, add `regexTarget = "match"`. If the entry also names `paths` to narrow the regex, give it `condition = "AND"`; without it gitleaks skips every match of the rule in those paths. Keep `[extend]` with `useDefault = true` in the file: without it gitleaks loads no rules and finds nothing.

A real credential is never recorded as a False positive. If the pre-commit hook stopped it, it is in no commit yet: remove it from the staged files and commit again. If the pre-push hook stopped it, the commit has not left this machine: remove the credential by amending or rebasing that commit, and push only then; revoke it anyway if it was exposed anywhere else. If it is in a commit already pushed:

1. Revoke it and rotate it at its provider first.
2. In one pull request, add the fingerprint gitleaks printed, `<commit>:<file>:<rule>:<line>`, to `.gitleaksignore` under a line `# revoked YYYY-MM-DD: <provider, reason>`, and remove the credential from the files. Never write a fingerprint without its commit: it would skip that line in every commit.
3. Merge that pull request as a squash merge, never as a rebase merge. A rebase merge gives the commit that added the credential a new id, which the fingerprint does not name, and the scan of `main` fails.

Pushed history is never rewritten: the revoked credential stays in it, recorded as a **Revoked secret**. The same credential added again in a new commit fails the scan again.

An inline `gitleaks:allow` comment has no effect, because every Secret scan command passes `--ignore-gitleaks-allow`. A False positive is recorded only in `.gitleaks.toml`, and a Revoked secret only in `.gitleaksignore`.

### CVE gate

After the Secret scan, the pre-push hook scans `bun.lock` with osv-scanner only when your branch changes it against `origin/main`. The hook only reports, and CI decides.

To scan by hand:

```sh
mise x -- osv-scanner scan source -L bun.lock --config osv-scanner.toml
```

Exit 0 means no advisories remain after the acceptances in `osv-scanner.toml`. Exit 1 means advisories were found, not necessarily blocking ones: CI blocks at CVSS 7.0 or more, or when a finding is unscored and not all of its advisories are LOW or MODERATE. Any other code is a scan error.

Accepted advisories live only in `osv-scanner.toml`, each with an `effectiveUntil` date at most 90 days ahead, a reason, `Owner: pfe` and a follow-up task.

### Workflow lint and Workflow audit

Two checks read the CI workflows under `.github/`. The **Workflow lint** (actionlint) fails a workflow that would not run as written: a mistyped expression, an unknown property, an invalid `runs-on` or `shell`. The **Workflow audit** (zizmor) fails a workflow that could be abused: an action not pinned to a commit SHA, a checkout that keeps its git credential, untrusted text expanded into a shell command. Both read their config from `.github/actionlint.yaml` and `.github/zizmor.yml`.

They run in three places:

- The pre-commit hook checks each staged file under `.github/workflows/`, after oxfmt has formatted it. It runs actionlint without shellcheck, because actionlint 1.7.12 can hang when it calls shellcheck on Apple Silicon Macs ([rhysd/actionlint#650](https://github.com/rhysd/actionlint/issues/650)), and zizmor offline. A commit that stages no workflow runs neither.
- CI checks every workflow in the required `main` check, on every pull request and every push to `main`. There actionlint also runs shellcheck on each `run:` script, and zizmor also runs its online audits, which ask the GitHub API whether a pinned SHA and its `# vX.Y.Z` comment match and whether a pinned action has a known advisory. Each finding shows as an annotation on the pull request.
- Once a day, the workflow `workflow-audit.yml` audits `main` online and uploads the findings to the repository's Security tab. It fails only when zizmor or the upload fails, never on a finding.

To run them by hand, from the repository root:

```sh
mise x -- actionlint -shellcheck= -pyflakes=
GH_TOKEN=$(gh auth token) mise x -- zizmor .
```

The first command is the hook's lint; CI runs the same without `-shellcheck=`, so shellcheck checks the scripts too. The second runs every audit CI runs; without a GitHub token, `mise x -- zizmor --offline .` runs only the offline audits, as the hook does.

Every finding blocks, whatever its severity: zizmor's `low` (shown as `help`) and `informational` findings too. Fix it. If a finding must stay, record it as an **Accepted finding**, a finding left in place on purpose with its reason, in the one place its tool allows:

| Finding from               | Recorded as                                                                                                                                               |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| zizmor                     | `# zizmor: ignore[<audit>] <reason>` on the line it reports                                                                                               |
| shellcheck                 | `# shellcheck disable=SC<code> # <reason>` on the line above, inside the `run:` script                                                                    |
| any other actionlint check | an `ignore` entry in `.github/actionlint.yaml`, scoped to the paths it affects and matching only that finding's message, with a comment giving the reason |

`.github/zizmor.yml` keeps zizmor's defaults and never holds an Accepted finding. Dismissing an alert in the Security tab accepts nothing: the Security tab is a view only, and the `main` check still fails on the finding.
