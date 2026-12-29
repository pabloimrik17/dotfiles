# Capability: zsh-config

## Purpose

Zsh shell configuration managed by chezmoi — covers plugin tuning (autosuggestions highlight, buffer limits, async mode), PATH setup for user-local binaries, and OS/arch-conditional sourcing of external tools (zsh-autosuggestions, zsh-syntax-highlighting, fzf, television) so the same `dot_zshrc.tmpl` works on Apple Silicon macOS, Intel macOS, and Linux.

## Requirements

### Requirement: Autosuggestions plugin is tuned for performance and visual coherence

The `zsh-autosuggestions` plugin SHALL be configured with a highlight style, buffer size limit, and async mode. The highlight style SHALL use colors from the catppuccin-mocha palette. Commented alternative color presets SHALL be included above the active setting for quick switching.

#### Scenario: Suggestion text uses Mauve on Surface 2 highlight

- **WHEN** a user types a partial command that matches history
- **THEN** the suggested completion text renders with foreground `#cba6f7` (Mauve) and background `#585b70` (Surface 2)

#### Scenario: Suggestions skip lookup for long commands

- **WHEN** the current command buffer exceeds 20 characters
- **THEN** autosuggestions does not perform a history lookup (no suggestion displayed)

#### Scenario: Suggestions are fetched asynchronously

- **WHEN** a user types and a suggestion lookup is triggered
- **THEN** the lookup runs in the background without blocking keyboard input

#### Scenario: Alternative color presets are available as comments

- **WHEN** a user opens `dot_zshrc.tmpl`
- **THEN** commented lines above the active `ZSH_AUTOSUGGEST_HIGHLIGHT_STYLE` show at least two alternative color values with labels

### Requirement: User-local binaries PATH

The `.zshrc` SHALL add `$HOME/.local/bin` to PATH for user-local binaries (Claude Code, plannotator, etc.) that install to this directory. This ensures these tools are available on fresh machines where no other mechanism adds this path.

#### Scenario: Claude Code available after chezmoi apply

- **WHEN** Claude Code is installed to `~/.local/bin/claude` and the user opens a new shell
- **THEN** `claude` is found in PATH

### Requirement: OpenCode binary directory on PATH

The `.zshrc` SHALL add `$HOME/.opencode/bin` to `PATH` so the official-script-installed
opencode binary resolves. opencode is installed via its official script (to
`~/.opencode/bin`) rather than Homebrew, and the installer is run with `--no-modify-path`
to avoid editing the chezmoi-managed `~/.zshrc`; therefore the dotfiles own this PATH entry.

#### Scenario: opencode resolves after chezmoi apply

- **WHEN** opencode is installed to `~/.opencode/bin/opencode` and the user opens a new shell
- **THEN** `opencode` is found in PATH and resolves to `~/.opencode/bin/opencode`

### Requirement: OpenCode experimental feature flags exported in zshrc

The `dot_zshrc.tmpl` SHALL export the curated set of OpenCode experimental feature flags that remain env-gated in the installed OpenCode version. As of OpenCode 1.15.x this set SHALL be:

- `OPENCODE_EXPERIMENTAL_LSP_TOOL=true`
- `OPENCODE_ENABLE_EXA=true`
- `OPENCODE_EXPERIMENTAL_OXFMT=true`
- `OPENCODE_EXPERIMENTAL_FILEWATCHER=true`

#### Scenario: Remaining experimental flags retained

- **WHEN** `chezmoi apply` deploys `.zshrc` and a new shell is started
- **THEN** `OPENCODE_EXPERIMENTAL_LSP_TOOL`, `OPENCODE_ENABLE_EXA`,
  `OPENCODE_EXPERIMENTAL_OXFMT`, and `OPENCODE_EXPERIMENTAL_FILEWATCHER` are exported as `true`

### Requirement: Graduated OpenCode flags are not exported

A flag SHALL be removed from the exported set once upstream graduates the feature to default-on or to a stable config key. The zshrc SHALL NOT export `OPENCODE_EXPERIMENTAL_MARKDOWN`: OpenCode graduated markdown rendering to default-on (1.14.50) and removed the flag, so exporting it is a no-op in 1.15.x.

#### Scenario: Markdown flag absent after change

- **WHEN** a user opens `dot_zshrc.tmpl`
- **THEN** no `OPENCODE_EXPERIMENTAL_MARKDOWN` export is present

### Requirement: Zsh external plugin sources use OS-conditional paths

Source paths for zsh-autosuggestions and zsh-syntax-highlighting SHALL use template conditionals for platform differences: `/usr/local/share/` on Intel macOS, `/opt/homebrew/share/` on Apple Silicon, `/usr/share/` on Linux.

#### Scenario: Correct plugin path on Apple Silicon macOS

- **WHEN** chezmoi apply runs on an Apple Silicon Mac
- **THEN** `.zshrc` sources plugins from `/opt/homebrew/share/`

#### Scenario: Correct plugin path on Intel macOS

- **WHEN** chezmoi apply runs on an Intel Mac
- **THEN** `.zshrc` sources plugins from `/usr/local/share/`

### Requirement: fzf uses OS/arch-conditional PATH and inline initialization

On macOS, fzf binary PATH SHALL use OS/arch-conditional template paths (`/opt/homebrew/opt/fzf/bin` on ARM, `/usr/local/opt/fzf/bin` on Intel). fzf initialization SHALL be inline via `source <(fzf --zsh)` instead of sourcing an external `~/.fzf.zsh` file.

#### Scenario: Correct fzf PATH on Apple Silicon macOS

- **WHEN** chezmoi apply runs on an Apple Silicon Mac
- **THEN** `.zshrc` adds `/opt/homebrew/opt/fzf/bin` to PATH if not already present

#### Scenario: Correct fzf PATH on Intel macOS

- **WHEN** chezmoi apply runs on an Intel Mac
- **THEN** `.zshrc` adds `/usr/local/opt/fzf/bin` to PATH if not already present

#### Scenario: fzf keybindings and completions loaded inline

- **WHEN** chezmoi apply completes and user opens a new shell
- **THEN** fzf keybindings (Alt+C) and completions are available without any external file dependency

#### Scenario: No reference to external fzf file

- **WHEN** chezmoi apply completes
- **THEN** `.zshrc` does NOT contain `source ~/.fzf.zsh` or any reference to the `~/.fzf.zsh` file

### Requirement: Television init is inline and ordered between fzf and atuin

Television initialization SHALL be inline via `eval "$(tv init zsh)"` positioned after fzf init and before atuin init, so television owns the Ctrl+T binding.

#### Scenario: Television init is positioned between fzf and atuin

- **WHEN** chezmoi apply completes and user opens a new shell
- **THEN** `eval "$(tv init zsh)"` appears after `source <(fzf --zsh)` and before `eval "$(atuin init zsh --disable-up-arrow)"`

#### Scenario: Ctrl+T is owned by television

- **WHEN** the user presses Ctrl+T in a new shell
- **THEN** television smart autocomplete launches (not fzf file search)

### Requirement: Brew git comes before the system git on PATH

On macOS, the `.zshrc` SHALL put brew's git keg bin first on PATH, removing any earlier copy of the entry. The
path is chosen by an OS/arch template conditional: `/opt/homebrew/opt/git/bin` on ARM,
`/usr/local/opt/git/bin` on Intel. Startup SHALL NOT call `brew`. Only git moves ahead; every
other command keeps its PATH order. Linux is unchanged.

#### Scenario: Brew git wins on Apple Silicon macOS

- **WHEN** an interactive zsh starts on an ARM Mac whose PATH lists `/usr/bin` before `/opt/homebrew/bin`
- **THEN** `command -v git` resolves to `/opt/homebrew/opt/git/bin/git`, not Apple's `/usr/bin/git`

#### Scenario: Brew git wins on Intel macOS

- **WHEN** an interactive zsh starts on an Intel Mac
- **THEN** `command -v git` resolves to `/usr/local/opt/git/bin/git`

#### Scenario: Other commands keep their order

- **WHEN** an interactive zsh starts on macOS
- **THEN** commands that brew and macOS both provide, other than git, resolve as they did before this entry

#### Scenario: No duplicate entry

- **WHEN** a nested interactive zsh starts from a shell that already has the git keg bin on PATH
- **THEN** the entry is not added a second time

#### Scenario: Login shell that inherits PATH

- **WHEN** a login zsh starts inside tmux, where `path_helper` has moved the inherited git keg entry behind `/usr/bin`
- **THEN** the git keg bin is first on PATH again and appears once

### Requirement: Android SDK environment on macOS

On macOS, `dot_zshrc.tmpl` SHALL export `ANDROID_HOME="$HOME/Library/Android/sdk"` unconditionally and append `$ANDROID_HOME/platform-tools` and `$ANDROID_HOME/emulator` to PATH. It SHALL export `JAVA_HOME` as Android Studio's JBR, `/Applications/Android Studio.app/Contents/jbr/Contents/Home`, only when that directory exists. The Linux render SHALL contain none of this.

#### Scenario: macOS with Android Studio installed

- **WHEN** the macOS render is sourced and the Studio JBR directory exists
- **THEN** `ANDROID_HOME` is `$HOME/Library/Android/sdk`, PATH ends with its `platform-tools` and `emulator` directories, and `JAVA_HOME` is the JBR path

#### Scenario: macOS without Android Studio

- **WHEN** the macOS render is sourced and the Studio JBR directory does not exist
- **THEN** `ANDROID_HOME` and the PATH entries are still set and `JAVA_HOME` is not set by the zshrc

#### Scenario: Linux render

- **WHEN** `dot_zshrc.tmpl` is rendered for `linux`
- **THEN** it contains no `ANDROID_HOME`, Android PATH entry or `JAVA_HOME` export

### Requirement: nvm's default Node is resolved from its default alias

The shell SHALL resolve nvm's default Node from `$NVM_DIR/alias/default` (`NVM_DIR` defaults to `~/.nvm`) without sourcing `nvm.sh`, in this order: the exact installed version; else the alias chain, to a bounded depth; else the highest installed version of that major; else the highest installed version. With no installed version it SHALL leave `PATH` unchanged. It SHALL fork no process and print nothing.

#### Scenario: Exact version

- **WHEN** `alias/default` holds `26.13.1` or `v26.13.1` and `versions/node/v26.13.1` exists
- **THEN** `v26.13.1` is selected

#### Scenario: LTS alias chain

- **WHEN** `alias/default` holds `lts/*`, `alias/lts/*` holds `lts/lithium` and `alias/lts/lithium` holds `v26.13.1`, which is installed
- **THEN** `v26.13.1` is selected

#### Scenario: Major only

- **WHEN** `alias/default` holds `24` and `v24.18.0` and `v24.21.0` are installed
- **THEN** `v24.21.0` is selected

#### Scenario: Pinned version missing

- **WHEN** `alias/default` holds `24.12.0`, which is not installed, and `v24.18.0` and `v26.13.1` are installed
- **THEN** `v24.18.0` is selected

#### Scenario: Alias unset or unresolvable

- **WHEN** `alias/default` is missing, empty, holds `node` or `stable`, or its chain ends in a version of a major that is not installed
- **THEN** the highest installed version is selected

#### Scenario: Alias cycle

- **WHEN** two alias files name each other
- **THEN** resolution stops and the highest installed version is selected

#### Scenario: No Node installed

- **WHEN** `$NVM_DIR/versions/node` is missing or empty
- **THEN** `PATH` is unchanged and nothing is printed

### Requirement: Login shells put nvm's default Node first

`~/.zprofile` SHALL hold a managed block that puts the `bin/` of nvm's default Node (see "nvm's default Node is resolved from its default alias") first on `PATH`, removing any earlier copy of the entry. Because `~/.zprofile` runs after `/etc/zprofile`'s `path_helper`, the entry stays ahead of the system and Homebrew paths in login shells that do not read `~/.zshrc`. The block SHALL carry no OS, architecture or machine-type condition.

#### Scenario: Login shell without zshrc on Apple Silicon

- **WHEN** a non-interactive login zsh starts on an ARM Mac with Homebrew's node installed and an inherited `PATH` that lists nvm's entry after `/opt/homebrew/bin`
- **THEN** nvm's default Node `bin/` comes before `/opt/homebrew/bin`
- **AND** `command -v node` resolves to nvm's default version

#### Scenario: Login shell without zshrc on Intel

- **WHEN** a non-interactive login zsh starts on an Intel Mac
- **THEN** nvm's default Node `bin/` comes before `/usr/local/bin`

#### Scenario: Entry appears once

- **WHEN** a login zsh starts from a shell that already has nvm's default Node `bin/` on `PATH`
- **THEN** the entry is first and appears once

#### Scenario: Interactive and login shells agree

- **WHEN** an interactive login zsh and a non-interactive login zsh start with the same environment
- **THEN** both put the same nvm version first, once

### Requirement: ~/.zprofile keeps lines outside the managed block

chezmoi SHALL manage `~/.zprofile` by merging, not replacing: every line outside the marked block SHALL come out byte-identical and in its order, and the block SHALL be written once, last, so a line an installer appends after it cannot put another path ahead of nvm's Node. A begin marker without its end marker SHALL fail the merge and leave the file unchanged.

#### Scenario: Installer lines survive apply

- **WHEN** `~/.zprofile` holds Docker Desktop's or JetBrains Toolbox's line and `chezmoi apply` runs
- **THEN** those lines are unchanged and the block follows them

#### Scenario: Fresh machine

- **WHEN** `~/.zprofile` does not exist or is empty
- **THEN** `chezmoi apply` writes a file holding only the block

#### Scenario: Line appended after the block

- **WHEN** an installer appended a line after the block and `chezmoi apply` runs
- **THEN** the line keeps its place among the other lines and the block moves to the end

#### Scenario: Duplicate blocks

- **WHEN** the file holds the block twice
- **THEN** the result holds it once, last

#### Scenario: No trailing newline

- **WHEN** the last line outside the block has no trailing newline
- **THEN** a newline is added before the block and no other byte changes

#### Scenario: Unterminated block

- **WHEN** the file holds a begin marker without an end marker
- **THEN** the merge fails naming `~/.zprofile`, and the file is left unchanged
