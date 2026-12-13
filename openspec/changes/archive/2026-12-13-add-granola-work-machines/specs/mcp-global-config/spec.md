# Spec Delta

## RENAMED Requirements

- FROM: `### Requirement: Template uses no machine-specific conditionals for MCP`
- TO: `### Requirement: Template has no machine-specific MCP conditionals except the Granola append`

## MODIFIED Requirements

### Requirement: Global MCP servers are registered via Claude CLI in install script

`run_onchange_install-packages.sh.tmpl` SHALL register the following MCP servers via `claude mcp add --scope user`, which writes to `~/.claude.json`: the first 17 rows on every machine, and the `granola` row as well on a `work` machine, 18 in all there:

| Name            | Type  | Command/URL                                            |
| --------------- | ----- | ------------------------------------------------------ |
| eslint          | stdio | `npx -y @eslint/mcp@0.3.12`                            |
| context7        | stdio | `npx -y @upstash/context7-mcp@4.1.1`                   |
| knip            | stdio | `npx -y @knip/mcp@0.0.36`                              |
| memory          | stdio | `npx -y @modelcontextprotocol/server-memory@2026.7.4`  |
| playwright      | stdio | `npx -y @playwright/mcp@0.0.81`                        |
| chrome-devtools | stdio | `npx -y chrome-devtools-mcp@1.9.0`                     |
| expect          | stdio | `npx -y expect-cli@0.1.3 mcp`                          |
| fallow          | stdio | `fallow-mcp` (PATH binary from the global npm install) |
| gh_grep         | http  | `https://mcp.grep.app`                                 |
| deepwiki        | http  | `https://mcp.deepwiki.com/mcp`                         |
| atlassian       | http  | `https://mcp.atlassian.com/v1/mcp`                     |
| figma           | http  | `https://mcp.figma.com/mcp`                            |
| linear          | http  | `https://mcp.linear.app/mcp`                           |
| notion          | http  | `https://mcp.notion.com/mcp`                           |
| storybook       | http  | `http://localhost:6006/mcp`                            |
| jetbrains       | http  | `http://localhost:64542/stream`                        |
| ibkr            | http  | `https://api.ibkr.com/v1/api/mcp-public`               |
| granola         | http  | `https://mcp.granola.ai/mcp` (work only)               |

`dot_claude/modify_settings.json.tmpl` SHALL NOT contain an `mcpServers` key.

#### Scenario: All 14 servers registered after install script runs

- **WHEN** `chezmoi apply` runs the install script on a machine with `claude` CLI available
- **AND** the user confirms the MCP servers install group
- **THEN** `claude mcp list --scope user` SHALL still list the servers in the table above other than `deepwiki`, `jetbrains`, `ibkr` and `granola`

#### Scenario: DeepWiki is registered as the fifteenth server

- **WHEN** `chezmoi apply` runs the install script on a machine with `claude` CLI available
- **AND** the user confirms the MCP servers install group
- **THEN** `claude mcp list --scope user` SHALL also list `deepwiki` at `https://mcp.deepwiki.com/mcp`

#### Scenario: JetBrains is registered as the sixteenth server

- **WHEN** `chezmoi apply` runs the install script on a machine with `claude` CLI available
- **AND** the user confirms the MCP servers install group
- **THEN** `claude mcp list --scope user` SHALL also list `jetbrains` at `http://localhost:64542/stream`

#### Scenario: IBKR is registered as the seventeenth server

- **WHEN** `chezmoi apply` runs the install script on a machine with `claude` CLI available
- **AND** the user confirms the MCP servers install group
- **THEN** `claude mcp list --scope user` SHALL also list `ibkr` at `https://api.ibkr.com/v1/api/mcp-public`
- **AND** the group's pre-scan total SHALL count 17 servers on a `personal` machine or one with no machine type, and 18 on a `work` machine

#### Scenario: Servers registered to correct file

- **WHEN** a stdio MCP server is registered via the install script
- **THEN** `~/.claude.json` SHALL contain the server under the `mcpServers` key
- **AND** `~/.claude/settings.json` SHALL NOT contain an `mcpServers` key

#### Scenario: Settings template has no mcpServers block

- **WHEN** reading `dot_claude/modify_settings.json.tmpl`
- **THEN** the file SHALL NOT contain an `mcpServers` key at any level

#### Scenario: Stdio servers use pinned versions managed by Renovate

- **WHEN** inspecting registered stdio servers via `claude mcp get <name>`
- **THEN** the 7 npx-launched stdio servers SHALL reference pinned versions (not `@latest`)
- **AND** `renovate.json` SHALL contain a custom regex manager for the install script template

#### Scenario: Fallow server runs the global binary without a pin

- **WHEN** inspecting the `fallow` server via `claude mcp get fallow`
- **THEN** its command SHALL be the bare `fallow-mcp` binary (no npx, no version pin)
- **AND** its version SHALL be owned by the global npm install (updated via `update-extra`), so the MCP server and the `fallow` CLI it shells out to can never skew from each other

#### Scenario: Fallow entry is presence-checked only

- **WHEN** the install script pre-scans MCP servers for outdated pins
- **THEN** the `fallow` entry SHALL participate in presence detection only, not in the `pkg@version` outdated-check

### Requirement: Template has no machine-specific MCP conditionals except the Granola append

The MCP server list in `run_onchange_install-packages.sh.tmpl` SHALL be plain bash arrays without chezmoi template conditionals (`{{ if }}`, `{{ else }}`). All 17 Claude Code servers are registered identically on every machine. That includes the two that resolve to `localhost` and answer only while their local process is running. It also includes `ibkr`, which holds no account data on a machine until the user completes its OAuth login there. `granola` alone is added after them, on `work` only.

#### Scenario: No conditional logic in MCP server arrays

- **WHEN** reading `run_onchange_install-packages.sh.tmpl`
- **THEN** the MCP server array literals SHALL contain no chezmoi template directives
- **AND** the only machine-type guard in the MCP group SHALL be the one that appends `granola`

#### Scenario: Work-only append renders per machine type

- **WHEN** the install script is rendered for machine type `personal`, for `work`, and from a config with no machine type
- **THEN** only the `work` render SHALL append `granola:https://mcp.granola.ai/mcp` to `MCP_HTTP_SERVERS`
- **AND** every render SHALL pass `bash -n`

## ADDED Requirements

### Requirement: Granola MCP is registered for Claude Code on work machines only

On a `work` machine the install script SHALL register Granola's official remote server for Claude Code under the fixed name `granola`, with `claude mcp add --scope user --transport http granola https://mcp.granola.ai/mcp`. On a `personal` machine, or one with no machine type, it SHALL NOT register it. Registration follows the group's existing pre-scan and skip-if-registered behavior.

#### Scenario: Claude Code has Granola on a work machine

- **WHEN** `chezmoi apply` runs the install script on a `work` machine with `claude` and `jq` available
- **AND** the user confirms the MCP servers install group
- **THEN** `claude mcp get granola` SHALL report an http server at `https://mcp.granola.ai/mcp` in user scope

#### Scenario: Personal machine has no Granola server

- **WHEN** the install script is rendered for machine type `personal`
- **THEN** the rendered script SHALL contain no `granola` MCP entry and no `https://mcp.granola.ai/mcp` URL

#### Scenario: Re-running on a registered host is a no-op

- **WHEN** the install script runs again on a `work` machine where `granola` is already registered
- **THEN** it SHALL skip `granola` with the "already registered, skipping" message

### Requirement: Granola MCP is not registered in other coding agents

The `granola` server SHALL be available to Claude Code only. It SHALL NOT be added to `CODEX_HTTP_MCP_SERVERS`, to the `mcp` object of `dot_config/opencode/opencode.jsonc`, or to `~/.junie/mcp/mcp.json`. Registering it elsewhere was left out of scope when Granola was adopted.

#### Scenario: Other agents have no Granola entry

- **WHEN** `CODEX_HTTP_MCP_SERVERS`, `dot_config/opencode/opencode.jsonc` and the Junie merge template are inspected
- **THEN** none of them SHALL contain an entry named `granola` or an entry pointing at `https://mcp.granola.ai/mcp`

#### Scenario: Parity gap is recorded

- **WHEN** `.agents/skills/sync-agent-config/parity.md` is read
- **THEN** it SHALL contain a `Granola MCP` row whose Codex, OpenCode and Junie cells are `none`, noting that the server is work-only and Claude Code only by choice

### Requirement: Granola MCP authenticates through OAuth on first use with no stored credential

The `granola` registration SHALL carry no header, client ID, client secret or token. Access SHALL be granted through Granola's OAuth flow, started from `/mcp` in Claude Code, and the grant SHALL stay in Claude Code's own credential storage, outside the chezmoi source state. On a `work` machine the "Manual Installation Required" section SHALL print a Granola line.

#### Scenario: Manual instructions cover Granola on a work machine

- **WHEN** the install script rendered for machine type `work` reaches the manual instructions section
- **THEN** it SHALL print a line naming `/mcp` as the place to authenticate `granola`
- **AND** the line SHALL name the in-app steps: model-training opt-out on, automatic consent message on, and the calendar as the only integration

#### Scenario: No Granola line on a personal machine

- **WHEN** the install script is rendered for machine type `personal`
- **THEN** its manual instructions section SHALL contain no Granola line

#### Scenario: No credential enters the repository

- **WHEN** the install script, the README, the manual and the rest of the chezmoi source tree are inspected
- **THEN** they SHALL contain no Granola token, client secret or header for the `granola` server

### Requirement: Granola MCP has no local update lifecycle

The `granola` server SHALL be classified as a provider-managed remote service. The setup SHALL NOT install a local package for it, add a Renovate pin, or add an `update-extra` step for it.

#### Scenario: Update mechanisms are inspected

- **WHEN** the install script, Renovate configuration, and `update-extra` workflow are inspected
- **THEN** the Granola MCP server SHALL have no local MCP package, no Renovate pin, and no `update-extra` step

### Requirement: Granola MCP write tools ask before running

On a `work` machine the managed `permissions.ask` SHALL list, by exact name, the six write tools Granola's MCP exposes on every plan: `mcp__granola__create_meeting_note_from_transcript`, `mcp__granola__share_meeting`, `mcp__granola__confirm_share_meeting`, `mcp__granola__give_feedback`, `mcp__granola__switch_workspace`, `mcp__granola__sign_out`. Under `defaultMode: "auto"` they would otherwise go to the classifier instead of prompting.

#### Scenario: Work machine prompts on Granola write tools

- **WHEN** `dot_claude/modify_settings.json.tmpl` is rendered for machine type `work`
- **THEN** the `mcp__granola__` entries of `permissions.ask` SHALL be exactly those six names
- **AND** no permission list SHALL contain `mcp__granola__*`, and `permissions.allow` SHALL contain no `mcp__granola__` entry

#### Scenario: Personal machine has no Granola rule

- **WHEN** the settings template is rendered for machine type `personal`, or with no machine type
- **THEN** no permission list SHALL contain an `mcp__granola__` entry
