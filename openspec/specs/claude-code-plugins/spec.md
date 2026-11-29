# Capability: claude-code-plugins

## Purpose

Claude Code plugin configuration and installation managed by chezmoi -- plugin enablement in settings and CLI tool installation via setup scripts.

## Requirements

### Requirement: Plannotator plugin is enabled by default

The Claude Code settings dotfile (`dot_claude/modify_settings.json.tmpl`) SHALL include `"plannotator@plannotator": true` in the `enabledPlugins` object.

#### Scenario: Fresh machine setup

- **WHEN** `chezmoi apply` is run on a machine without Claude Code settings
- **THEN** `~/.claude/settings.json` is created with `plannotator@plannotator` listed in `enabledPlugins`

#### Scenario: Existing settings updated

- **WHEN** `chezmoi apply` is run on a machine with an older version of the managed settings file
- **THEN** the file is updated to include the `plannotator@plannotator` entry alongside all other existing plugins

#### Scenario: Plugin not installed

- **WHEN** the Plannotator CLI and marketplace plugin have not been installed on the machine
- **THEN** the `enabledPlugins` entry is inert and Claude Code operates normally without errors

### Requirement: Plannotator CLI is installed via chezmoi run_once script

The install script (`run_once_install-packages.sh.tmpl`) SHALL include a dedicated group that installs the Plannotator CLI using `curl -fsSL https://plannotator.ai/install.sh | bash`. The group MUST prompt for confirmation before installing and MUST skip installation if the `plannotator` command is already available. The group SHALL be named "Claude Code plugin dependencies" and SHALL be separate from the agent skills group.

#### Scenario: First run on clean machine

- **WHEN** `chezmoi apply` runs the install script and the user confirms the Claude Code plugin dependencies group
- **THEN** the Plannotator CLI is installed via the official install script

#### Scenario: Already installed

- **WHEN** the `plannotator` command is already available on the machine
- **THEN** the install group skips installation and reports it as already installed

#### Scenario: User declines

- **WHEN** the user declines the confirmation prompt for Claude Code plugin dependencies
- **THEN** the Plannotator CLI is not installed and the script continues to the next group

#### Scenario: Non-macOS platform

- **WHEN** the install script runs on a non-macOS platform
- **THEN** manual installation instructions for plannotator are displayed, including the `curl -fsSL https://plannotator.ai/install.sh | bash` command

### Requirement: Expo consolidated plugin is enabled by default

The Claude Code settings dotfile (`dot_claude/modify_settings.json.tmpl`) SHALL include `"expo@expo-plugins": true` in the `enabledPlugins` object.

#### Scenario: Fresh machine setup

- **WHEN** `chezmoi apply` is run on a machine without Claude Code settings
- **THEN** `~/.claude/settings.json` is created with `expo@expo-plugins` listed in `enabledPlugins`

#### Scenario: Existing settings updated

- **WHEN** `chezmoi apply` is run on a machine with an older version of the managed settings file
- **THEN** the file is updated to include `expo@expo-plugins` in `enabledPlugins`, and the deprecated entries `expo-app-design@expo-plugins`, `upgrading-expo@expo-plugins`, and `expo-deployment@expo-plugins` are no longer present

### Requirement: The installer provisions the plugins the Expo marketplace publishes

The package installer's Claude Code plugin list SHALL include `expo@expo-plugins` and `expo-experiments@expo-plugins`, and SHALL NOT include `expo-app-design@expo-plugins`, `upgrading-expo@expo-plugins` or `expo-deployment@expo-plugins`, which `expo/skills` no longer publishes.

#### Scenario: Fresh machine setup

- **WHEN** the installer runs on a machine without the Expo plugins and the user confirms
- **THEN** it installs `expo@expo-plugins` and `expo-experiments@expo-plugins` and none of the removed plugins

### Requirement: The installer retires the removed Expo plugins

The package installer SHALL uninstall `expo-app-design@expo-plugins`, `upgrading-expo@expo-plugins` and `expo-deployment@expo-plugins` once `expo@expo-plugins` is installed.

#### Scenario: Removed plugins are retired

- **WHEN** the confirmed plugin group runs with a removed Expo plugin installed and `expo@expo-plugins` installed by the end of the group
- **THEN** it uninstalls the removed plugin

#### Scenario: Replacement is not installed

- **WHEN** the plugin group is declined, or installing `expo@expo-plugins` fails, with a removed Expo plugin installed
- **THEN** the removed plugin stays installed

### Requirement: Expo experiments plugin is enabled by default

The Claude Code settings dotfile (`dot_claude/modify_settings.json.tmpl`) SHALL include `"expo-experiments@expo-plugins": true` in the `enabledPlugins` object.

#### Scenario: Fresh machine setup

- **WHEN** `chezmoi apply` is run on a machine without Claude Code settings
- **THEN** `~/.claude/settings.json` lists `expo-experiments@expo-plugins` in `enabledPlugins`

### Requirement: Beads plugin is enabled by default

The Claude Code settings dotfile (`dot_claude/modify_settings.json.tmpl`) SHALL include `"beads@beads-marketplace": true` in the `enabledPlugins` object.

#### Scenario: Fresh machine setup

- **WHEN** `chezmoi apply` is run on a machine without Claude Code settings
- **THEN** `~/.claude/settings.json` is created with `beads@beads-marketplace` listed in `enabledPlugins`

#### Scenario: Plugin not installed

- **WHEN** the beads marketplace plugin has not been fetched yet on the machine
- **THEN** the `enabledPlugins` entry is inert and Claude Code operates normally without errors

### Requirement: Beads marketplace is registered

The Claude Code settings SHALL include a `beads-marketplace` entry in `extraKnownMarketplaces` with source `github` and repo `gastownhall/beads`, with `autoUpdate` set to `true`.

Upstream renamed the organisation at v1.0.0. The previous value (`steveyegge/beads`) resolves only through a GitHub redirect. Claude Code keys its registry by the marketplace *name* read from the repository's own manifest, which is unchanged, so repointing the repo is an in-place correction rather than a re-registration.

#### Scenario: Fresh machine setup

- **WHEN** `chezmoi apply` is run on a machine without Claude Code settings
- **THEN** `~/.claude/settings.json` is created with `beads-marketplace` in `extraKnownMarketplaces` pointing to `gastownhall/beads`

#### Scenario: Marketplace auto-updates

- **WHEN** Claude Code checks for plugin updates
- **THEN** the beads marketplace is included in the auto-update cycle because `autoUpdate` is `true`

#### Scenario: Marketplace identity is unchanged by the repoint

- **WHEN** the repo value changes from the old organisation to `gastownhall/beads`
- **THEN** the registered marketplace SHALL remain the single entry named `beads-marketplace`
- **AND** the installed `beads@beads-marketplace` plugin SHALL NOT be orphaned or duplicated

### Requirement: Claude CLI commands use PTY wrapper on macOS

The `run_claude_step()` helper SHALL wrap Claude CLI commands with `script -q` on macOS to provide a pseudo-TTY. This works around a Bun runtime crash (oven-sh/bun#24158) where `tty.WriteStream` fails with `EINVAL kqueue` when given a non-TTY file descriptor. On non-macOS platforms, commands run directly. The wrapper SHALL capture output and display it only on failure, filtering Bun runtime noise. The wrapper SHALL always return 0 to avoid halting the install script.

#### Scenario: Claude plugin install on macOS

- **WHEN** `run_claude_step` executes a `claude plugin` command on macOS
- **THEN** the command runs inside a `script -q` pseudo-TTY wrapper

#### Scenario: Command fails with useful error

- **WHEN** a wrapped Claude CLI command fails
- **THEN** the error output is shown (unless it is Bun runtime noise like kqueue/isTTY errors)
- **AND** the script continues to the next step

#### Scenario: Pre-scan commands run without wrapper

- **WHEN** `claude plugin marketplace list --json` or `claude plugin list --json` run for pre-scan
- **THEN** they execute directly (without `script`) since read-only commands do not trigger the Bun crash

### Requirement: Beads plugin and marketplace are registered in install script

The install script SHALL register the `beads-marketplace` marketplace (`gastownhall/beads`) and install the `beads@beads-marketplace` plugin in the Claude Code plugin dependencies group. Before registering a marketplace, the script SHALL check `claude plugin marketplace list --json` and skip if the marketplace repo is already registered. Before installing a plugin, the script SHALL check `claude plugin list --json` and skip if the plugin ID is already installed.

The already-registered check compares the raw repo string, so on the first run after the repoint the check will not match and the script will re-attempt registration. That attempt is harmless — the group's runner does not fail the apply — but the noise can be avoided by removing the marketplace once beforehand.

The group's no-prompt path is gated on all three counters being zero: the `plannotator` CLI present, no pending marketplaces, no pending plugins. A missing CLI alone still prompts, even with every marketplace and plugin already present.

#### Scenario: First run with Claude Code installed

- **WHEN** `chezmoi apply` runs the install script and the user confirms the Claude Code plugin dependencies group
- **THEN** the beads marketplace is registered via `claude plugin marketplace add gastownhall/beads` and the beads plugin is installed via `claude plugin install beads@beads-marketplace`

#### Scenario: Claude Code not installed

- **WHEN** `claude` is not available on the machine
- **THEN** the Claude Code plugin dependencies group is skipped with a warning

#### Scenario: Marketplace already registered

- **WHEN** `claude plugin marketplace list --json` output contains the marketplace repo
- **THEN** the marketplace registration is skipped with an "already registered" message

#### Scenario: First apply after the organisation repoint

- **WHEN** the live registry still records the old organisation string and the install script runs
- **THEN** the registration is re-attempted
- **AND** the apply SHALL NOT fail as a result

#### Scenario: Plugin already installed

- **WHEN** `claude plugin list --json` output contains the plugin ID
- **THEN** the plugin installation is skipped with an "already installed" message

#### Scenario: All marketplaces and plugins already present

- **WHEN** every marketplace and every plugin in the group are already registered/installed
- **AND** the `plannotator` CLI is already on `PATH`
- **THEN** the script prints a summary ("CC marketplaces: N/N registered", "CC plugins: N/N installed") and skips the group without prompting

### Requirement: Code-simplifier plugin is enabled by default

The Claude Code settings dotfile (`dot_claude/modify_settings.json.tmpl`) SHALL include `"code-simplifier@claude-plugins-official": true` in the `enabledPlugins` object.

#### Scenario: Fresh machine setup

- **WHEN** `chezmoi apply` is run on a machine without Claude Code settings
- **THEN** `~/.claude/settings.json` is created with `code-simplifier@claude-plugins-official` listed in `enabledPlugins`

#### Scenario: Marketplace already configured

- **WHEN** the `claude-plugins-official` marketplace is already present in `extraKnownMarketplaces`
- **THEN** no additional marketplace entry is needed for code-simplifier

### Requirement: SuperWhisper plugin is enabled by default on Apple Silicon

The Claude Code settings dotfile (`dot_claude/modify_settings.json.tmpl`) SHALL include `"superwhisper@superwhisper": true` in the `enabledPlugins` object only when chezmoi renders the template on `darwin/arm64`. The entry SHALL be wrapped in a `{{ if and (eq .chezmoi.os "darwin") (eq .chezmoi.arch "arm64") }} ... {{ end }}` block. On any other architecture or OS the entry SHALL be absent from the materialized settings file. The rationale for the gate is that the plugin's hook binary at `/Applications/superwhisper.app/Contents/Resources/claude-hook` is `arm64`-only, so enabling the plugin on Intel causes "Bad CPU type in executable" errors on every stop hook.

#### Scenario: Fresh machine setup on Apple Silicon

- **WHEN** `chezmoi apply` is run on a `darwin/arm64` machine without Claude Code settings
- **THEN** `~/.claude/settings.json` is created with `superwhisper@superwhisper` listed in `enabledPlugins`

#### Scenario: Fresh machine setup on Intel Mac

- **WHEN** `chezmoi apply` is run on a `darwin/amd64` machine without Claude Code settings
- **THEN** `~/.claude/settings.json` is created without the `superwhisper@superwhisper` entry

#### Scenario: Existing settings updated on Apple Silicon

- **WHEN** `chezmoi apply` is run on a `darwin/arm64` machine with an older version of the managed settings file
- **THEN** the file is updated to include the `superwhisper@superwhisper` entry alongside all other existing plugins

#### Scenario: Existing settings updated on Intel Mac

- **WHEN** `chezmoi apply` is run on a `darwin/amd64` machine with an older version of the managed settings file that previously contained `superwhisper@superwhisper`
- **THEN** the file is rewritten without the `superwhisper@superwhisper` entry

#### Scenario: SuperWhisper app not installed

- **WHEN** the host is `darwin/arm64` but the SuperWhisper macOS app is not present
- **THEN** the `enabledPlugins` entry is still emitted (it is inert without the app) and Claude Code operates normally without errors

### Requirement: SuperWhisper marketplace is registered on Apple Silicon

The Claude Code settings dotfile (`dot_claude/modify_settings.json.tmpl`) SHALL include a `superwhisper` entry in `extraKnownMarketplaces` with source `github` and repo `superultrainc/superwhisper-claude-code`, with `autoUpdate` set to `true`, only when chezmoi renders the template on `darwin/arm64`. The entry SHALL be wrapped in the same `{{ if and (eq .chezmoi.os "darwin") (eq .chezmoi.arch "arm64") }} ... {{ end }}` guard as the plugin entry, and SHALL include the trailing comma inside the conditional block so the surrounding JSON stays valid on Intel.

#### Scenario: Fresh machine setup on Apple Silicon

- **WHEN** `chezmoi apply` is run on a `darwin/arm64` machine without Claude Code settings
- **THEN** `~/.claude/settings.json` is created with `superwhisper` in `extraKnownMarketplaces` pointing to `superultrainc/superwhisper-claude-code`

#### Scenario: Fresh machine setup on Intel Mac

- **WHEN** `chezmoi apply` is run on a `darwin/amd64` machine without Claude Code settings
- **THEN** `~/.claude/settings.json` is created without the `superwhisper` marketplace block, and the surrounding `extraKnownMarketplaces` JSON remains valid

#### Scenario: Marketplace auto-updates on Apple Silicon

- **WHEN** Claude Code checks for plugin updates on a `darwin/arm64` machine
- **THEN** the SuperWhisper marketplace is included in the auto-update cycle because `autoUpdate` is `true`

### Requirement: SuperWhisper plugin is installed via the upstream installer on Apple Silicon

The install script (`run_onchange_install-packages.sh.tmpl`) SHALL NOT include `superultrainc/superwhisper-claude-code` in the `CC_MARKETPLACES` array, and SHALL NOT include `superwhisper@superwhisper` in the `CC_PLUGINS` array. Instead, the script SHALL contain a dedicated step, gated by `{{ if and (eq .chezmoi.os "darwin") (eq .chezmoi.arch "arm64") }} ... {{ end }}`, that:

1. Checks for `/Applications/superwhisper.app` and skips with a warning if absent.
2. Checks `claude plugin list 2>/dev/null` for `superwhisper@superwhisper` and skips with an "already installed" message if present.
3. Otherwise prompts the user with `confirm` and, on `Y`, runs `curl -fsSL https://superwhisper.com/install-claude-code.sh | bash`.

The step SHALL warn (and skip) if the `claude` CLI is not available. Failures from the installer SHALL be reported via the existing `error` helper and SHALL NOT abort the script.

#### Scenario: First run on Apple Silicon with app installed

- **WHEN** `chezmoi apply` runs the install script on a `darwin/arm64` host where `/Applications/superwhisper.app` exists and `claude plugin list` does not yet include `superwhisper@superwhisper`, and the user confirms the SuperWhisper prompt
- **THEN** the script runs `curl -fsSL https://superwhisper.com/install-claude-code.sh | bash` once

#### Scenario: Re-run on Apple Silicon after install

- **WHEN** `chezmoi apply` runs the install script on a `darwin/arm64` host where `claude plugin list` already contains `superwhisper@superwhisper`
- **THEN** the SuperWhisper step prints an "already installed" message and skips the installer

#### Scenario: SuperWhisper app missing on Apple Silicon

- **WHEN** `chezmoi apply` runs the install script on a `darwin/arm64` host where `/Applications/superwhisper.app` does not exist
- **THEN** the SuperWhisper step prints a warning ("SuperWhisper.app not installed — skipping plugin install") and the rest of the script continues

#### Scenario: Intel Mac

- **WHEN** `chezmoi apply` runs the install script on a `darwin/amd64` host
- **THEN** the SuperWhisper step is absent from the rendered script entirely (the chezmoi template guard evaluates to false)

#### Scenario: Claude CLI not available

- **WHEN** the host is `darwin/arm64` but the `claude` CLI is not installed
- **THEN** the SuperWhisper step prints a warning and skips, without invoking the installer

#### Scenario: User declines the prompt

- **WHEN** the host is `darwin/arm64`, the app exists, the plugin is not yet installed, and the user answers `n` at the SuperWhisper prompt
- **THEN** the installer is not invoked, the script prints "Skipping SuperWhisper plugin", and continues to the next group

### Requirement: Commander plugin is enabled by default

The Claude Code settings dotfile (`dot_claude/modify_settings.json.tmpl`) SHALL include `"commander@monolab": true` in the `enabledPlugins` object. Auto-update is inherited from the existing `monolab` entry in `extraKnownMarketplaces` (`autoUpdate: true`); no per-plugin auto-update field is added.

#### Scenario: Fresh machine setup

- **WHEN** `chezmoi apply` is run on a machine without Claude Code settings
- **THEN** `~/.claude/settings.json` is created with `commander@monolab` listed in `enabledPlugins`

#### Scenario: Existing settings updated

- **WHEN** `chezmoi apply` is run on a machine with an older version of the managed settings file
- **THEN** the file is updated to include the `commander@monolab` entry alongside all other existing plugins

#### Scenario: Plugin not installed

- **WHEN** the Commander plugin has not been installed from the `pabloimrik17/monolab` marketplace on the machine
- **THEN** the `enabledPlugins` entry is inert and Claude Code operates normally without errors

#### Scenario: Auto-update inherits from marketplace

- **WHEN** Claude Code refreshes plugins
- **THEN** `commander@monolab` is updated via the `monolab` marketplace entry's `autoUpdate: true` without a separate per-plugin auto-update field in `enabledPlugins`

### Requirement: Fallow-skills marketplace and plugin are registered in install script

The install script SHALL include `fallow-rs/fallow-skills` in the `CC_MARKETPLACES` array and the fallow-skills plugin in the `CC_PLUGINS` array, installed via the existing marketplace/plugin loops (`claude plugin marketplace add`, `claude plugin install fallow@fallow-skills`), with the same pre-scan skip-if-installed behavior as the other entries.

#### Scenario: Fresh machine setup

- **WHEN** the install script runs the Claude Code plugin dependencies group on a machine without the plugin
- **THEN** the fallow-skills marketplace is registered and the plugin installed

#### Scenario: Already installed

- **WHEN** the marketplace and plugin are already present
- **THEN** both are skipped with "already registered/installed" messages

### Requirement: Fallow-skills plugin is enabled by default

The managed key set of `dot_claude/modify_settings.json.tmpl` SHALL include the fallow-skills plugin entry (`"fallow@fallow-skills": true`, exact key as reported by `claude plugin list --json`) in the `enabledPlugins` object.

#### Scenario: Fresh machine setup

- **WHEN** `chezmoi apply` runs on a machine without Claude Code settings
- **THEN** the rendered `~/.claude/settings.json` contains `fallow@fallow-skills` in `enabledPlugins`

#### Scenario: Plugin not installed

- **WHEN** the fallow-skills plugin has not been installed on the machine
- **THEN** the `enabledPlugins` entry is inert and Claude Code operates normally without errors

#### Scenario: Skill can reach the CLI

- **WHEN** the fallow skill runs `npx fallow` inside a project
- **THEN** it resolves the project-local devDependency if present, else falls back to the npm registry — independent of the global install

### Requirement: Fallow-skills marketplace is registered

The managed key set of `dot_claude/modify_settings.json.tmpl` SHALL include a `fallow-skills` entry in `extraKnownMarketplaces` with source `github` and repo `fallow-rs/fallow-skills`, with `autoUpdate` set to `true`.

#### Scenario: Fresh machine setup

- **WHEN** `chezmoi apply` runs on a machine without Claude Code settings
- **THEN** the rendered `~/.claude/settings.json` contains `fallow-skills` in `extraKnownMarketplaces` pointing to `fallow-rs/fallow-skills`

#### Scenario: Marketplace auto-updates

- **WHEN** Claude Code checks for plugin updates
- **THEN** the fallow-skills marketplace is included in the auto-update cycle because `autoUpdate` is `true`

### Requirement: Matt Pocock skills plugin installed

The system SHALL install the `mattpocock-skills` plugin from Matt Pocock's `mattpocock` marketplace (`mattpocock/skills`) through the managed Claude Code plugin installer, SHALL NOT install it from `claude-plugins-official`, and SHALL uninstall an installed `mattpocock-skills@claude-plugins-official` only once `mattpocock-skills@mattpocock` is installed.

#### Scenario: Plugin is not yet installed

- **WHEN** the package installer runs on macOS with Claude Code available and `mattpocock-skills@mattpocock` absent
- **THEN** it registers `mattpocock/skills` once and installs `mattpocock-skills@mattpocock`

#### Scenario: Plugin is already installed

- **WHEN** the package installer runs and `mattpocock-skills@mattpocock` is already installed
- **THEN** it skips reinstallation

#### Scenario: Claude Code is unavailable

- **WHEN** the package installer runs and the Claude Code CLI is unavailable
- **THEN** it skips plugin installation without preventing later package groups from running

#### Scenario: Automatic plugin installation is unavailable

- **WHEN** the package installer renders its non-macOS manual instructions
- **THEN** the output includes the command that adds `mattpocock/skills` and installs `mattpocock-skills@mattpocock`

#### Scenario: Official copy is retired

- **WHEN** the confirmed plugin group runs with `mattpocock-skills@claude-plugins-official` installed and `mattpocock-skills@mattpocock` installed by the end of the group
- **THEN** it uninstalls `mattpocock-skills@claude-plugins-official`

#### Scenario: Replacement is not installed

- **WHEN** the plugin group is declined, or installing `mattpocock-skills@mattpocock` fails, with `mattpocock-skills@claude-plugins-official` installed
- **THEN** `mattpocock-skills@claude-plugins-official` stays installed and enabled

### Requirement: Matt Pocock skills plugin enabled by default

The managed Claude Code settings SHALL enable `mattpocock-skills@mattpocock`, register the `mattpocock` marketplace with automatic updates, and leave any `mattpocock-skills@claude-plugins-official` key unmanaged.

#### Scenario: Settings are rendered for a fresh configuration

- **WHEN** the managed Claude Code settings are rendered
- **THEN** `enabledPlugins` contains `"mattpocock-skills@mattpocock": true`
- **AND** `enabledPlugins` has no `mattpocock-skills@claude-plugins-official` key

#### Scenario: Settings are merged into an existing configuration

- **WHEN** managed settings are applied to a Claude Code configuration with unrelated existing settings and `"mattpocock-skills@claude-plugins-official": true`
- **THEN** `mattpocock-skills@mattpocock` is enabled
- **AND** the `mattpocock-skills@claude-plugins-official` key and the unrelated settings remain

#### Scenario: Official marketplace configuration is inspected

- **WHEN** the managed settings are rendered after this change
- **THEN** the existing `claude-plugins-official` registration still has `autoUpdate` enabled
- **AND** `extraKnownMarketplaces.mattpocock` points to `mattpocock/skills` with `autoUpdate` enabled and no `ref`
- **AND** no duplicate marketplace registration is added

### Requirement: Claude Code uses the namespaced plugin distribution

Claude Code SHALL receive Matt Pocock's complete plugin collection through the plugin distribution and SHALL NOT be targeted by the managed Matt Pocock skills.sh installation.

#### Scenario: Plugin skills are available

- **WHEN** the installed plugin is active in Claude Code
- **THEN** its skills are available under the `mattpocock-skills` plugin namespace
- **AND** the collection includes the namespaced `code-review` and `retro` skills

#### Scenario: Distribution channels are inspected

- **WHEN** the managed plugin and skills.sh configuration are inspected together
- **THEN** Claude Code receives Matt Pocock skills through the plugin channel only
- **AND** OpenCode and Junie receive Matt Pocock skills through the standalone channel only

### Requirement: Daily Agentic Task Force marketplace and plugin are provisioned

The managed Claude Code plugin setup SHALL register the GitHub marketplace repository `pabloimrik17/daily-agentic-task-force` and install `datf-lab@daily-agentic-task-force` through the existing idempotent marketplace and plugin installation flow. The non-macOS setup guidance SHALL provide the corresponding marketplace-add and plugin-install commands because automatic package installation is not run there.

#### Scenario: Fresh macOS setup

- **WHEN** the install script runs with Claude Code available, the marketplace and plugin are absent, and the user confirms the Claude Code plugin dependencies group
- **THEN** it registers `pabloimrik17/daily-agentic-task-force` and installs `datf-lab@daily-agentic-task-force`

#### Scenario: Marketplace and plugin are already present

- **WHEN** the Claude Code pre-scan reports the repository and plugin ID as installed
- **THEN** the existing installer loops skip both operations and report them as already registered and installed

#### Scenario: Non-macOS setup

- **WHEN** the install script renders its non-macOS manual instructions
- **THEN** the output includes commands to add `pabloimrik17/daily-agentic-task-force` and install `datf-lab@daily-agentic-task-force`

### Requirement: DATF lab plugin is enabled by default

The managed Claude Code user settings SHALL include `"datf-lab@daily-agentic-task-force": true` in `enabledPlugins`. Applying the managed settings to an existing file SHALL preserve unrelated live settings under the existing Claude settings merge contract.

#### Scenario: Fresh Claude Code settings

- **WHEN** chezmoi creates the Claude Code user settings
- **THEN** `enabledPlugins` contains `"datf-lab@daily-agentic-task-force": true`

#### Scenario: Existing Claude Code settings

- **WHEN** chezmoi applies the managed settings over a file containing unrelated unmanaged keys
- **THEN** the DATF lab plugin is enabled without removing those unmanaged keys

### Requirement: Daily Agentic Task Force marketplace updates automatically

The managed Claude Code user settings SHALL include a `daily-agentic-task-force` entry in `extraKnownMarketplaces` whose source is the GitHub repository `pabloimrik17/daily-agentic-task-force` and whose `autoUpdate` value is `true`. Automatic updates SHALL be configured at marketplace scope; no separate per-plugin update field or repository-local version pin SHALL be added.

#### Scenario: Marketplace registration is rendered

- **WHEN** chezmoi renders the managed Claude Code settings
- **THEN** `extraKnownMarketplaces.daily-agentic-task-force` points to `pabloimrik17/daily-agentic-task-force` with `autoUpdate` set to `true`

#### Scenario: Claude Code refreshes plugins after startup

- **WHEN** the upstream marketplace publishes a new `datf-lab` version and Claude Code performs its background marketplace refresh
- **THEN** the installed plugin participates in the update through the marketplace's `autoUpdate` setting

### Requirement: DATF lab remains scoped to its published Claude Code channel

The dotfiles SHALL NOT configure a DATF lab counterpart for Codex, OpenCode, or Junie while `pabloimrik17/daily-agentic-task-force` publishes only the Claude marketplace and `datf-lab` Claude plugin package. The agent-config parity table SHALL record the Claude Code distribution and explicitly populated gaps for the other three tools rather than inventing a package, runtime command, or unmanaged file copy.

#### Scenario: Agent configuration parity is inspected

- **WHEN** the managed agent configuration and parity table are reviewed after this change
- **THEN** Claude Code lists `datf-lab@daily-agentic-task-force`
- **AND** Codex, OpenCode, and Junie contain no DATF lab configuration and each has an explicit `none` entry with the upstream-distribution reason in the parity row

### Requirement: Autonomous plugin is provisioned

The managed Claude Code plugin setup SHALL install `autonomous@daily-agentic-task-force` through the existing idempotent plugin installation flow, reusing the `pabloimrik17/daily-agentic-task-force` marketplace registration already in that flow. The marketplace SHALL remain registered once. The non-macOS setup guidance SHALL provide the corresponding marketplace-add and plugin-install command.

#### Scenario: Fresh macOS setup

- **WHEN** the install script runs with Claude Code available, the plugin is absent, and the user confirms the Claude Code plugin dependencies group
- **THEN** it installs `autonomous@daily-agentic-task-force`

#### Scenario: Plugin already installed

- **WHEN** the Claude Code pre-scan reports `autonomous@daily-agentic-task-force` as installed
- **THEN** the plugin loop skips it and reports it as already installed

#### Scenario: Marketplace list is inspected

- **WHEN** the rendered install script's marketplace list is read
- **THEN** `pabloimrik17/daily-agentic-task-force` appears exactly once

#### Scenario: Non-macOS setup

- **WHEN** the install script renders its non-macOS manual instructions
- **THEN** the output includes a command that adds `pabloimrik17/daily-agentic-task-force` and installs `autonomous@daily-agentic-task-force`

### Requirement: Autonomous plugin is enabled by default

The managed Claude Code user settings SHALL include `"autonomous@daily-agentic-task-force": true` in `enabledPlugins`. Applying the managed settings to an existing file SHALL preserve unrelated live settings under the existing Claude settings merge contract.

#### Scenario: Fresh Claude Code settings

- **WHEN** chezmoi creates the Claude Code user settings
- **THEN** `enabledPlugins` contains `"autonomous@daily-agentic-task-force": true`

#### Scenario: Existing Claude Code settings

- **WHEN** chezmoi applies the managed settings over a file containing unrelated unmanaged keys
- **THEN** the autonomous plugin is enabled without removing those unmanaged keys

### Requirement: Autonomous plugin updates through the DATF marketplace

The existing `daily-agentic-task-force` entry in `extraKnownMarketplaces`, with `autoUpdate: true`, SHALL be the only update path for `autonomous@daily-agentic-task-force`. The dotfiles SHALL NOT add a second marketplace entry, a per-plugin update field, a repository-local version pin, or an `update-extra` step for it.

#### Scenario: Upstream publishes a new version

- **WHEN** the upstream marketplace publishes a new `autonomous` version and Claude Code performs its background marketplace refresh
- **THEN** the installed plugin participates in the update through the marketplace's `autoUpdate` setting

#### Scenario: Managed configuration is inspected

- **WHEN** the managed settings, install script, and update commands are searched for `autonomous`
- **THEN** the only matches are the `enabledPlugins` entry, the `CC_PLUGINS` entry, and the non-macOS guidance line

### Requirement: Autonomous plugin remains scoped to its published Claude Code channel

The dotfiles SHALL NOT configure an `autonomous` counterpart for Codex, OpenCode, or Junie while `pabloimrik17/daily-agentic-task-force` publishes it only as a Claude Code plugin. The agent-config parity table SHALL list `autonomous@daily-agentic-task-force` under Claude Code in the Daily Agentic Task Force row and keep explicit `none` gaps for the other three tools.

#### Scenario: Agent configuration parity is inspected

- **WHEN** the managed agent configuration and parity table are reviewed after this change
- **THEN** the Daily Agentic Task Force row lists `autonomous@daily-agentic-task-force` under Claude Code
- **AND** Codex, OpenCode, and Junie contain no `autonomous` configuration and keep their `none` entries with the upstream-distribution reason

### Requirement: OpenUsage remains a manual prerequisite of the autonomous plugin

The dotfiles SHALL NOT install OpenUsage or add its CLI to `PATH` for the autonomous plugin. The manual SHALL list `bun` and the `openusage` CLI as the plugin's runtime requirements and state that `openusage` is installed manually.

#### Scenario: Apply on a machine without OpenUsage

- **WHEN** chezmoi applies the dotfiles on a machine where OpenUsage is not installed
- **THEN** no OpenUsage cask is installed and no shell file adds an OpenUsage path
- **AND** `autonomous@daily-agentic-task-force` is still installed and enabled

#### Scenario: Manual is inspected

- **WHEN** the manual's Claude Code section is read
- **THEN** it lists `bun` and the `openusage` CLI as requirements of `/autonomous:run` and says `openusage` is installed manually

### Requirement: Prompt-presets plugin is provisioned

The managed Claude Code plugin setup SHALL install `prompt-presets@monolab` through the existing idempotent plugin installation flow, reusing the `pabloimrik17/monolab` marketplace registration already in that flow. The marketplace SHALL remain registered once. The non-macOS setup guidance SHALL provide the corresponding marketplace-add and plugin-install command.

#### Scenario: Fresh macOS setup

- **WHEN** the install script runs with Claude Code available, the plugin is absent, and the user confirms the Claude Code plugin dependencies group
- **THEN** it installs `prompt-presets@monolab`

#### Scenario: Plugin already installed

- **WHEN** the Claude Code pre-scan reports `prompt-presets@monolab` as installed
- **THEN** the plugin loop skips it and reports it as already installed

#### Scenario: Marketplace list is inspected

- **WHEN** the rendered install script's marketplace list is read
- **THEN** `pabloimrik17/monolab` appears exactly once

#### Scenario: Non-macOS setup

- **WHEN** the install script renders its non-macOS manual instructions
- **THEN** the output includes a command that adds `pabloimrik17/monolab` and installs `prompt-presets@monolab`

### Requirement: Prompt-presets plugin is enabled by default

The managed Claude Code user settings SHALL include `"prompt-presets@monolab": true` in `enabledPlugins`. Applying the managed settings to an existing file SHALL preserve unrelated live settings under the existing Claude settings merge contract.

#### Scenario: Fresh Claude Code settings

- **WHEN** chezmoi creates the Claude Code user settings
- **THEN** `enabledPlugins` contains `"prompt-presets@monolab": true`

#### Scenario: Existing Claude Code settings

- **WHEN** chezmoi applies the managed settings over a file containing unrelated unmanaged keys
- **THEN** the prompt-presets plugin is enabled without removing those unmanaged keys

#### Scenario: Plugin not installed

- **WHEN** `prompt-presets@monolab` has not been installed on the machine
- **THEN** the `enabledPlugins` entry is inert and Claude Code operates normally without errors

### Requirement: Prompt-presets plugin updates through the monolab marketplace

The existing `monolab` entry in `extraKnownMarketplaces`, with `autoUpdate: true` and no `ref`, SHALL be the only update path for `prompt-presets@monolab`. The dotfiles SHALL NOT add a second marketplace entry, a marketplace `ref`, a per-plugin update field, a repository-local version pin, or an `update-extra` step for it.

#### Scenario: Upstream publishes a new version

- **WHEN** the monolab default branch publishes a new `prompt-presets` version and Claude Code performs its background marketplace refresh
- **THEN** the installed plugin participates in the update through the marketplace's `autoUpdate` setting

#### Scenario: Managed configuration is inspected

- **WHEN** the managed settings, install script, and update commands are searched for `prompt-presets`
- **THEN** the only matches are the `enabledPlugins` entry, the `CC_PLUGINS` entry, and the non-macOS guidance line
- **AND** `extraKnownMarketplaces.monolab.source` carries no `ref`

### Requirement: Prompt-presets plugin remains scoped to its published Claude Code channel

The dotfiles SHALL NOT configure a `prompt-presets` counterpart for Codex, OpenCode, or Junie while `pabloimrik17/monolab` publishes it only as a Claude Code plugin. The agent-config parity table SHALL carry a row listing `prompt-presets@monolab` under Claude Code and explicit `none` gaps, with the upstream-distribution reason, for the other three tools.

#### Scenario: Agent configuration parity is inspected

- **WHEN** the managed agent configuration and parity table are reviewed after this change
- **THEN** the parity table lists `prompt-presets@monolab` under Claude Code
- **AND** Codex, OpenCode, and Junie contain no `prompt-presets` configuration and each has a `none` entry with the upstream-distribution reason

### Requirement: Retro skill reaches Claude Code through the Matt Pocock plugin

Claude Code SHALL receive Matt Pocock's `retro` skill only through `mattpocock-skills@mattpocock`; the dotfiles SHALL NOT install it as a standalone Claude Code skill. The manual SHALL name that skill as the prerequisite of `/prompt-presets:matt-retro`.

#### Scenario: Retro skill is available

- **WHEN** `mattpocock-skills@mattpocock` is installed and active in Claude Code
- **THEN** `mattpocock-skills:retro` is available
- **AND** no skills.sh operation targets `claude-code` with `retro`

#### Scenario: Manual is inspected

- **WHEN** the manual's Claude Code section is read
- **THEN** it lists `/prompt-presets:matt-retro` and names Matt Pocock's `retro` skill as its prerequisite

### Requirement: Stonks plugin is provisioned

The managed Claude Code plugin setup SHALL install `stonks@daily-agentic-task-force` through the existing idempotent plugin installation flow, reusing the `pabloimrik17/daily-agentic-task-force` marketplace registration already in that flow. The marketplace SHALL remain registered once. The non-macOS setup guidance SHALL provide the corresponding marketplace-add and plugin-install command. This change SHALL be merged only after the plugin is published in that marketplace.

#### Scenario: Fresh macOS setup

- **WHEN** the install script runs with Claude Code available, the plugin is absent, and the user confirms the Claude Code plugin dependencies group
- **THEN** it installs `stonks@daily-agentic-task-force`

#### Scenario: Plugin already installed

- **WHEN** the Claude Code pre-scan reports `stonks@daily-agentic-task-force` as installed
- **THEN** the plugin loop skips it and reports it as already installed

#### Scenario: Marketplace list is inspected

- **WHEN** the rendered install script's marketplace list is read
- **THEN** `pabloimrik17/daily-agentic-task-force` appears exactly once

#### Scenario: Non-macOS setup

- **WHEN** the install script renders its non-macOS manual instructions
- **THEN** the output includes a command that adds `pabloimrik17/daily-agentic-task-force` and installs `stonks@daily-agentic-task-force`

### Requirement: Stonks plugin is enabled by default

The managed Claude Code user settings SHALL include `"stonks@daily-agentic-task-force": true` in `enabledPlugins`. Applying the managed settings to an existing file SHALL preserve unrelated live settings under the existing Claude settings merge contract.

#### Scenario: Fresh Claude Code settings

- **WHEN** chezmoi creates the Claude Code user settings
- **THEN** `enabledPlugins` contains `"stonks@daily-agentic-task-force": true`

#### Scenario: Existing Claude Code settings

- **WHEN** chezmoi applies the managed settings over a file containing unrelated unmanaged keys
- **THEN** the stonks plugin is enabled without removing those unmanaged keys

### Requirement: Stonks plugin updates through the DATF marketplace

The existing `daily-agentic-task-force` entry in `extraKnownMarketplaces`, with `autoUpdate: true`, SHALL be the only update path for `stonks@daily-agentic-task-force`. The dotfiles SHALL NOT add a second marketplace entry, a per-plugin update field, a repository-local version pin, or an `update-extra` step for it.

#### Scenario: Upstream publishes a new version

- **WHEN** the upstream marketplace publishes a new `stonks` version and Claude Code performs its background marketplace refresh
- **THEN** the installed plugin participates in the update through the marketplace's `autoUpdate` setting

#### Scenario: Managed configuration is inspected

- **WHEN** the managed settings, install script, and update commands are searched for `stonks`
- **THEN** the only matches are the `enabledPlugins` entry, the `CC_PLUGINS` entry, and the non-macOS guidance line

### Requirement: Stonks plugin remains scoped to its published Claude Code channel

The dotfiles SHALL NOT configure a `stonks` counterpart for Codex, OpenCode, or Junie while `pabloimrik17/daily-agentic-task-force` publishes it only as a Claude Code plugin. The agent-config parity table SHALL list `stonks@daily-agentic-task-force` under Claude Code in the Daily Agentic Task Force row and keep explicit `none` gaps for the other three tools.

#### Scenario: Agent configuration parity is inspected

- **WHEN** the managed agent configuration and parity table are reviewed after this change
- **THEN** the Daily Agentic Task Force row lists `stonks@daily-agentic-task-force` under Claude Code
- **AND** Codex, OpenCode, and Junie contain no `stonks` configuration and keep their `none` entries with the upstream-distribution reason

### Requirement: Stonks runtime prerequisites are provisioned outside this change

Enabling the stonks plugin SHALL NOT depend on, and this change SHALL NOT provision, the plugin's runtime prerequisites: its encrypted configuration file, the `gws` CLI, the `ibkr` MCP server, or the permission deny for it. The manual SHALL document `/stonks:sync` and name those prerequisites and the dotfiles changes that provide them.

#### Scenario: Apply on a machine without the sibling tooling

- **WHEN** chezmoi applies the dotfiles on a machine where `gws`, the `ibkr` MCP server, and the stonks config file are not yet provisioned
- **THEN** `stonks@daily-agentic-task-force` is still installed and enabled
- **AND** this change's diff contains no `gws` package, MCP registration, permission rule, or config file

#### Scenario: Manual is inspected

- **WHEN** the manual's Claude Code section is read
- **THEN** it documents `/stonks:sync` with its `--only sources` and `--only watchlist` modes and lists its runtime prerequisites

### Requirement: PostHog plugin is installed via the install script

The install script (`run_onchange_install-packages.sh.tmpl`) SHALL include `posthog@claude-plugins-official` in the `CC_PLUGINS` array of the "Claude Code plugin dependencies" group, installed through the existing plugin loop (`claude plugin install posthog@claude-plugins-official`) with the same pre-scan skip-if-installed behavior as every other entry.

The `CC_MARKETPLACES` array SHALL NOT gain a new entry: the plugin is published in the official Anthropic marketplace (`anthropics/claude-plugins-official`), which the array already registers. The plugin id is exactly `posthog@claude-plugins-official` — plugin name `posthog` in that marketplace manifest, sourced from `https://github.com/PostHog/ai-plugin.git` and pinned by commit sha.

#### Scenario: First run with Claude Code installed

- **WHEN** `chezmoi apply` runs the install script and the user confirms the Claude Code plugin dependencies group
- **THEN** the PostHog plugin is installed via `claude plugin install posthog@claude-plugins-official`
- **AND** no new marketplace is registered for it

#### Scenario: Plugin already installed

- **WHEN** `claude plugin list --json` output already contains `posthog@claude-plugins-official`
- **THEN** the plugin installation is skipped with an "already installed" message
- **AND** a second consecutive `chezmoi apply` produces no further plugin installs

#### Scenario: Claude Code not installed

- **WHEN** `claude` is not available on the machine
- **THEN** the Claude Code plugin dependencies group is skipped with a warning and the PostHog plugin is not installed

### Requirement: PostHog plugin is enabled by default

The Claude Code settings dotfile (`dot_claude/modify_settings.json.tmpl`) SHALL include `"posthog@claude-plugins-official": true` in the `enabledPlugins` object, placed in alphabetical order between `plugin-dev@claude-plugins-official` and `skill-creator@claude-plugins-official`. Enabling the plugin activates the MCP server it bundles plus the rest of its surface: the PostHog product skills, the `error-analyzer` agent, the `/posthog:llma-cc-*` commands, and its hooks (the SessionEnd LLMA hook stays a no-op unless `POSTHOG_LLMA_CC_ENABLED` and `POSTHOG_API_KEY` are set).

#### Scenario: Fresh machine setup

- **WHEN** `chezmoi apply` is run on a machine without Claude Code settings
- **THEN** `~/.claude/settings.json` is created with `posthog@claude-plugins-official` listed in `enabledPlugins`

#### Scenario: Existing settings updated

- **WHEN** `chezmoi apply` is run on a machine with an older version of the managed settings file
- **THEN** the file is updated to include the `posthog@claude-plugins-official` entry alongside all other existing plugins

#### Scenario: Plugin not installed

- **WHEN** the PostHog plugin has not been installed on the machine
- **THEN** the `enabledPlugins` entry is inert and Claude Code operates normally without errors

#### Scenario: Marketplace already configured

- **WHEN** the `claude-plugins-official` marketplace is already present in `extraKnownMarketplaces`
- **THEN** no additional marketplace entry is needed for PostHog
- **AND** plugin updates are picked up through that marketplace entry's `autoUpdate: true`

### Requirement: Sentry MCP marketplace is registered

The install script (`run_onchange_install-packages.sh.tmpl`) SHALL include `getsentry/sentry-mcp` in the `CC_MARKETPLACES` array, and the Claude Code settings source (`dot_claude/modify_settings.json.tmpl`) SHALL include a `sentry-mcp` entry in `extraKnownMarketplaces` with source `github` and repo `getsentry/sentry-mcp`, with `autoUpdate` set to `true`. Registration SHALL go through the group's existing loop (`marketplace_installed` pre-scan guard, then `run_claude_step "marketplace $repo" claude plugin marketplace add "$repo"`).

#### Scenario: Fresh machine setup

- **WHEN** the install script runs the Claude Code plugin dependencies group on a machine where the marketplace is not registered
- **AND** the user confirms the group prompt
- **THEN** `claude plugin marketplace add getsentry/sentry-mcp` SHALL run via `run_claude_step`
- **AND** `claude plugin marketplace list` SHALL afterwards report a `sentry-mcp` marketplace

#### Scenario: Marketplace already registered

- **WHEN** the pre-scan finds `getsentry/sentry-mcp` in the output of `claude plugin marketplace list --json`
- **THEN** the script SHALL print an "already registered, skipping" message and SHALL NOT re-add it

#### Scenario: Claude CLI not available

- **WHEN** `claude` is not in PATH during `chezmoi apply`
- **THEN** the whole Claude Code plugin dependencies group SHALL be skipped with a warning
- **AND** no Sentry-specific error SHALL be raised

#### Scenario: Marketplace stays current automatically

- **WHEN** Claude Code performs its marketplace auto-update cycle
- **THEN** the `sentry-mcp` marketplace SHALL be included because its `extraKnownMarketplaces` entry sets `autoUpdate` to `true`
- **AND** no version pin SHALL be required anywhere for the plugin

### Requirement: Sentry MCP plugin is installed and enabled by default

The install script SHALL include `sentry-mcp@sentry-mcp` in the `CC_PLUGINS` array, installed through the group's existing loop (`plugin_installed` pre-scan guard, then `run_claude_step "plugin $plugin" claude plugin install "$plugin"`). The Claude Code settings dotfile SHALL include `"sentry-mcp@sentry-mcp": true` in the `enabledPlugins` object.

The plugin is the sole provider of the Sentry MCP server in Claude Code: it ships its own `.mcp.json` declaring a `sentry` server over `https://mcp.sentry.dev/mcp`, which Claude Code exposes namespaced as `plugin:sentry-mcp:sentry`.

#### Scenario: Fresh machine setup

- **WHEN** the install script runs the Claude Code plugin dependencies group on a machine without the plugin
- **AND** the user confirms the group prompt
- **THEN** `claude plugin install sentry-mcp@sentry-mcp` SHALL run via `run_claude_step`
- **AND** `claude plugin list` SHALL afterwards include `sentry-mcp@sentry-mcp`

#### Scenario: Plugin already installed

- **WHEN** the pre-scan finds `sentry-mcp@sentry-mcp` in the output of `claude plugin list --json`
- **THEN** the script SHALL print an "already installed, skipping" message and SHALL NOT reinstall it

#### Scenario: Plugin not installed yet

- **WHEN** `chezmoi apply` writes `enabledPlugins` on a machine where the plugin has not been downloaded
- **THEN** the `"sentry-mcp@sentry-mcp": true` entry SHALL be inert and Claude Code SHALL operate normally without errors

#### Scenario: Plugin provides the Sentry MCP server

- **WHEN** the plugin is installed and enabled and the user runs `/mcp` inside a Claude Code session
- **THEN** a server named `plugin:sentry-mcp:sentry` SHALL be listed
- **AND** its tools SHALL be exposed under the `mcp__plugin_sentry-mcp_sentry__` prefix
- **AND** the server SHALL require OAuth sign-in on first use

#### Scenario: Plugin provides the Sentry subagent

- **WHEN** the plugin is installed and enabled
- **THEN** a `sentry-mcp` subagent SHALL be available for delegating Sentry queries
- **AND** the subagent SHALL resolve its `sentry` MCP server from the plugin's own `.mcp.json`

### Requirement: Non-macOS fallback documents the Sentry plugin

On a non-macOS machine the install script prints manual instructions instead of installing. The "Claude Code plugins" section of that fallback SHALL name the Sentry marketplace and plugin commands alongside the plannotator and worktrunk entries it already lists.

#### Scenario: Non-macOS machine prints Sentry plugin commands

- **WHEN** `chezmoi apply` runs the install script on a machine where `.chezmoi.os` is not `darwin`
- **THEN** the "Claude Code plugins" section SHALL print `claude plugin marketplace add getsentry/sentry-mcp && claude plugin install sentry-mcp@sentry-mcp`

#### Scenario: macOS machine does not print the fallback

- **WHEN** `chezmoi apply` runs the install script on macOS
- **THEN** the non-macOS fallback SHALL NOT be rendered
- **AND** the Sentry marketplace and plugin SHALL be installed by the plugin dependencies group instead

### Requirement: Obsidian skills plugin is installed

The managed Claude Code plugin installer SHALL register the `obsidianmd/obsidian-skills` marketplace once and install `obsidian@obsidian-skills`, Obsidian's official agent skills for its Markdown, Bases, JSON Canvas, CLI and Headless.

#### Scenario: Plugin is not yet installed

- **WHEN** the package installer runs on macOS with Claude Code available and `obsidian@obsidian-skills` absent
- **THEN** it registers `obsidianmd/obsidian-skills` once and installs `obsidian@obsidian-skills`

#### Scenario: Plugin is already installed

- **WHEN** the package installer runs and `obsidian@obsidian-skills` is already installed
- **THEN** it skips reinstallation

#### Scenario: Claude Code is unavailable

- **WHEN** the package installer runs and the Claude Code CLI is unavailable
- **THEN** it skips plugin installation without preventing later package groups from running

#### Scenario: Automatic plugin installation is unavailable

- **WHEN** the package installer renders its non-macOS manual instructions
- **THEN** the output includes the command that adds `obsidianmd/obsidian-skills` and installs `obsidian@obsidian-skills`

### Requirement: Obsidian skills plugin is enabled by default

The managed Claude Code settings SHALL enable `obsidian@obsidian-skills` and register the `obsidian-skills` marketplace from `obsidianmd/obsidian-skills` with automatic updates.

#### Scenario: Settings are rendered for a fresh configuration

- **WHEN** the managed Claude Code settings are rendered
- **THEN** `enabledPlugins` contains `"obsidian@obsidian-skills": true`
- **AND** `extraKnownMarketplaces."obsidian-skills"` points to the GitHub repo `obsidianmd/obsidian-skills` with `autoUpdate` enabled and no `ref`

#### Scenario: Settings are merged into an existing configuration

- **WHEN** managed settings are applied to a Claude Code configuration with unrelated enabled plugins and marketplaces
- **THEN** `obsidian@obsidian-skills` is enabled and the unrelated entries remain

#### Scenario: Plugin skills are available

- **WHEN** the installed plugin is active in a new Claude Code session
- **THEN** its skills, including `obsidian-cli` and `obsidian-markdown`, are available under the `obsidian` plugin namespace

### Requirement: Plugins removed without a replacement

The install script SHALL keep a list of plugins removed without a replacement, separate from `CC_PLUGINS` and from the replaced-plugin pairs. In the confirmed plugin group it SHALL uninstall each listed plugin that is installed, counting them with the plugins to retire. Managed settings SHALL delete each listed plugin's `enabledPlugins` key. `code-review@claude-plugins-official` is listed.

#### Scenario: Listed plugin is installed

- **WHEN** the confirmed plugin group runs with `code-review@claude-plugins-official` installed
- **THEN** it runs `claude plugin uninstall code-review@claude-plugins-official`
- **AND** `claude plugin list` no longer shows it

#### Scenario: Listed plugin is absent

- **WHEN** no listed plugin is installed and nothing else is pending
- **THEN** the plugin group reports everything installed and asks no confirmation

#### Scenario: Plugin group declined

- **WHEN** the plugin group is declined with `code-review@claude-plugins-official` installed
- **THEN** the plugin stays installed

#### Scenario: Managed settings applied

- **WHEN** managed settings are applied to a live file holding `"code-review@claude-plugins-official": true` in `enabledPlugins`
- **THEN** the key is deleted and every other `enabledPlugins` key remains

#### Scenario: Plugin arrays are inspected

- **WHEN** the install script and the managed settings template are rendered
- **THEN** neither `CC_PLUGINS` nor the managed `enabledPlugins` object names `code-review@claude-plugins-official`
