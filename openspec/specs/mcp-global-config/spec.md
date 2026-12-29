# Capability: mcp-global-config

## Purpose

Global MCP server configuration managed by chezmoi — defines which MCP servers are available in Claude Code sessions: the shared servers on every machine, plus work-only servers (`granola`) on a `work` machine.

## Requirements

### Requirement: Global MCP servers are registered via Claude CLI in install script

`run_onchange_install-packages.sh.tmpl` SHALL register the MCP servers of the table in the scenario "The registered servers" via `claude mcp add --scope user`, which writes to `~/.claude.json`: the first 17 rows on every machine, and the `granola` row as well on a `work` machine, 18 in all there. `dot_claude/modify_settings.json.tmpl` SHALL NOT contain an `mcpServers` key.

#### Scenario: The registered servers

- **WHEN** the MCP servers install group has run
- **THEN** the servers of this table are registered, the `granola` row only on a `work` machine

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

### Requirement: MCP registration is idempotent and follows install script patterns

The MCP server registration group SHALL use the existing `run_claude_step` helper, `confirm` prompt pattern, and pre-scan idiom consistent with other install groups.

#### Scenario: Pre-scan shows installed vs pending count

- **WHEN** the install script reaches the MCP servers group
- **THEN** it SHALL display the count of already-registered vs pending servers (e.g., "MCP servers: 7/10 registered")

#### Scenario: Already-registered servers are skipped

- **WHEN** a server is already registered in `~/.claude.json`
- **THEN** the install script SHALL skip it with an "already registered, skipping" message

#### Scenario: Registration continues on individual failure

- **WHEN** `claude mcp add` fails for one server
- **THEN** the script SHALL log an error and continue registering remaining servers (non-fatal)

#### Scenario: Claude CLI not available

- **WHEN** `claude` is not in PATH during `chezmoi apply`
- **THEN** the MCP registration group SHALL be skipped with a warning (same guard as CC plugins group)

### Requirement: Atlassian, Figma, Linear, Notion, and Storybook included as HTTP servers with auth/setup notes

The install script SHALL register `atlassian`, `figma`, `linear`, `notion`, and `storybook` as HTTP MCP servers. The manual instructions section SHALL note authentication and setup requirements for each.

#### Scenario: HTTP servers registered with correct transport

- **WHEN** the install script registers `atlassian`, `figma`, `linear`, `notion`, and `storybook`
- **THEN** it SHALL use `claude mcp add --scope user --transport http <name> <url>`

#### Scenario: Manual auth instructions printed for OAuth servers

- **WHEN** the install script reaches the manual instructions section
- **THEN** it SHALL include a line noting that `atlassian`, `figma`, `linear`, and `notion` MCP servers require OAuth authentication via `/mcp` or first use

#### Scenario: Manual setup instructions printed for Storybook

- **WHEN** the install script reaches the manual instructions section
- **THEN** it SHALL include a line noting that `storybook` MCP requires `@storybook/addon-mcp` installed in each Storybook project and `storybook dev` running on port 6006

#### Scenario: Storybook gracefully fails when not running

- **WHEN** `storybook dev` is NOT running on localhost:6006
- **THEN** `claude mcp list` SHALL show `storybook` as failed to connect
- **AND** no error SHALL affect other MCP server connections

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

### Requirement: DeepWiki is available in every managed coding agent

The chezmoi setup SHALL provide one enabled user-scope MCP server named `deepwiki`, using Streamable HTTP at `https://mcp.deepwiki.com/mcp` without authentication, to Claude Code, Codex, OpenCode, and Junie. It SHALL NOT configure the deprecated `https://mcp.deepwiki.com/sse` endpoint or the authenticated Devin endpoint.

#### Scenario: Claude Code has DeepWiki

- **WHEN** the user confirms the Claude Code MCP registration group during `chezmoi apply`
- **THEN** `claude mcp get deepwiki` SHALL report an HTTP server at `https://mcp.deepwiki.com/mcp`

#### Scenario: Codex has DeepWiki

- **WHEN** the user confirms the Codex MCP registration group during `chezmoi apply`
- **THEN** `codex mcp get deepwiki --json` SHALL report a Streamable HTTP server at `https://mcp.deepwiki.com/mcp`

#### Scenario: OpenCode has DeepWiki

- **WHEN** `chezmoi apply` deploys the OpenCode user configuration
- **THEN** `~/.config/opencode/opencode.jsonc` SHALL contain a remote `mcp.servers.deepwiki` entry with `disabled: false` and URL `https://mcp.deepwiki.com/mcp`
- **AND** the existing `model`, `shell`, `plugins`, `formatter`, `update`, `permissions`, and other MCP entries SHALL remain unchanged

#### Scenario: Junie has DeepWiki

- **WHEN** `chezmoi apply` deploys the Junie user configuration
- **THEN** `~/.junie/mcp/mcp.json` SHALL contain `mcpServers.deepwiki.url` equal to `https://mcp.deepwiki.com/mcp`
- **AND** the entry SHALL require no headers, environment variables, or credentials

#### Scenario: Existing Junie configuration survives apply

- **WHEN** `~/.junie/mcp/mcp.json` contains valid unrelated servers or unknown top-level values and `chezmoi apply` runs
- **THEN** those values SHALL remain unchanged while `mcpServers.deepwiki` converges to the managed endpoint
- **AND** the separately managed `mcpServers.linear` entry SHALL remain present

### Requirement: Codex MCP registration preserves runtime-owned configuration

The setup SHALL drive Codex through its official `codex mcp` CLI and SHALL NOT introduce a chezmoi-managed `dot_codex/config.toml`. DeepWiki SHALL be declared alongside other managed HTTP entries in `CODEX_HTTP_MCP_SERVERS` and processed through the shared `configure_codex_mcp_servers` module. Registration SHALL be idempotent, SHALL replace an existing `deepwiki` entry only when its URL differs, and SHALL treat an individual registration failure as non-fatal.

#### Scenario: Matching Codex registration exists

- **WHEN** `codex mcp get deepwiki --json` reports `https://mcp.deepwiki.com/mcp`
- **THEN** the setup SHALL report the server as already registered
- **AND** it SHALL NOT remove or re-add the entry

#### Scenario: Codex registration is missing

- **WHEN** Codex is available and no `deepwiki` MCP entry exists
- **AND** the user confirms the Codex MCP registration group
- **THEN** the setup SHALL run `codex mcp add deepwiki --url https://mcp.deepwiki.com/mcp`

#### Scenario: Codex registration has a stale URL

- **WHEN** Codex reports a `deepwiki` MCP entry with a different URL
- **AND** the user confirms the Codex MCP registration group
- **THEN** the setup SHALL replace only that entry with `https://mcp.deepwiki.com/mcp`

#### Scenario: Codex replacement fails

- **WHEN** setup removes a stale HTTP `deepwiki` entry and adding the managed URL fails
- **THEN** setup SHALL attempt to restore the previous URL
- **AND** the failure SHALL remain non-fatal

#### Scenario: Codex entry cannot be replaced safely

- **WHEN** Codex reports an existing `deepwiki` entry whose transport is not `streamable_http` or whose URL is not a non-empty string
- **THEN** setup SHALL leave that entry unchanged and warn the user

#### Scenario: Codex is unavailable

- **WHEN** `codex` is not in `PATH`
- **THEN** the Codex MCP registration group SHALL be skipped with a warning
- **AND** subsequent setup groups SHALL continue

### Requirement: The Codex MCP module leaves authentication to the user

The Codex MCP module SHALL NOT invoke `codex mcp login` or manage credentials; authentication SHALL remain a separate user action, while accounting for `codex mcp add` potentially initiating OAuth itself.

#### Scenario: Authentication is outside installer responsibility

- **WHEN** the shared Codex MCP registration module is inspected
- **THEN** it SHALL contain no invocation of `codex mcp login`
- **AND** every OAuth grant SHALL remain Codex-owned outside chezmoi source state

### Requirement: DeepWiki limitations and routing are documented

User documentation SHALL describe DeepWiki as a provider-managed, free, unauthenticated service for already-indexed public GitHub repositories. It SHALL explain that an unindexed repository must be submitted by visiting its DeepWiki URL, that private Nazaries repositories require the separate authenticated Devin MCP and are unsupported by this entry, and that DeepWiki cannot select a branch, tag, or commit.

#### Scenario: User investigates an unindexed repository

- **WHEN** DeepWiki reports that a public repository was not found
- **THEN** the documentation SHALL direct the user to visit `https://deepwiki.com/<owner>/<repo>` to request indexing
- **AND** it SHALL NOT claim that the MCP call indexes the repository on demand

#### Scenario: User investigates a private repository

- **WHEN** the target repository is private
- **THEN** the documentation SHALL state that the configured DeepWiki server cannot access it
- **AND** it SHALL NOT direct the user to add a Devin API key to the public `deepwiki` entry

### Requirement: The documentation routes each question to its source

User documentation SHALL position Context7 for published library API documentation, DeepWiki for architecture and internal-flow exploration on an already-indexed public repository, and `gh_grep` or direct WebFetch for exact source citations and revision-sensitive verification.

#### Scenario: User needs version-specific evidence

- **WHEN** an answer depends on a branch, tag, commit, exact file path, or line-level behavior
- **THEN** the documentation SHALL direct the user to verify the claim with `gh_grep` or direct source retrieval

### Requirement: DeepWiki has no local update lifecycle

DeepWiki SHALL be classified as a provider-managed remote service. The setup SHALL NOT install a local package, store an API key, add a Renovate pin, or add an `update-extra` step for DeepWiki.

#### Scenario: Update mechanisms are inspected

- **WHEN** the install script, Renovate configuration, and `update-extra` workflow are inspected
- **THEN** DeepWiki SHALL appear only as remote MCP configuration and documentation
- **AND** no local DeepWiki update action SHALL exist

### Requirement: Expect MCP server is registered globally in OpenCode config

`dot_config/opencode/opencode.jsonc` SHALL contain an `mcp.servers.expect` entry using the OpenCode local MCP format.

#### Scenario: Expect MCP server present in OpenCode config after chezmoi apply

- **WHEN** `chezmoi apply` is run on a new machine
- **THEN** `~/.config/opencode/opencode.jsonc` SHALL contain an `mcp.servers` object with an `expect` entry of type `"local"`, command `["npx", "-y", "expect-cli@latest", "mcp"]`, and `disabled: false`

#### Scenario: OpenCode MCP section does not affect existing config keys

- **WHEN** `chezmoi apply` deploys the updated OpenCode config
- **THEN** the `model`, `shell`, `plugins`, `formatter`, `update`, and `permissions` keys SHALL remain unchanged

### Requirement: JetBrains IDE MCP is available in every managed coding agent

The chezmoi setup SHALL provide one enabled user-scope MCP server named `jetbrains`, using Streamable HTTP at `http://localhost:64542/stream` without authentication, to Claude Code, Codex, OpenCode, and Junie.

#### Scenario: Claude Code has JetBrains

- **WHEN** the user confirms the Claude Code MCP registration group during `chezmoi apply`
- **THEN** `claude mcp get jetbrains` SHALL report an HTTP server at `http://localhost:64542/stream`

#### Scenario: Codex has JetBrains

- **WHEN** the user confirms the Codex MCP registration group during `chezmoi apply`
- **THEN** `codex mcp get jetbrains --json` SHALL report a Streamable HTTP server at `http://localhost:64542/stream`

#### Scenario: OpenCode has JetBrains

- **WHEN** `chezmoi apply` deploys the OpenCode user configuration
- **THEN** `~/.config/opencode/opencode.jsonc` SHALL contain a remote `mcp.servers.jetbrains` entry with `disabled: false` and URL `http://localhost:64542/stream`
- **AND** the existing `model`, `shell`, `plugins`, `formatter`, `update`, `permissions`, and other MCP entries SHALL remain unchanged

#### Scenario: Junie has JetBrains

- **WHEN** `chezmoi apply` deploys the Junie user configuration
- **THEN** `~/.junie/mcp/mcp.json` SHALL contain `mcpServers.jetbrains.url` equal to `http://localhost:64542/stream`
- **AND** the entry SHALL require no headers, environment variables, or credentials

### Requirement: The JetBrains MCP port is WebStorm's default

The `jetbrains` port SHALL be `64542`. It is not arbitrary: the bundled `com.intellij.mcpServer` plugin computes its default listening port as a fixed base of `64342` plus a per-product offset, and WebStorm's offset is `+200`. `64342` is IntelliJ IDEA's default (offset `0`) and SHALL NOT be used.

#### Scenario: Drifted hand-added entry is corrected

- **WHEN** an agent's configuration already contains a `jetbrains` entry pointing at `http://localhost:64342/sse`
- **AND** the user confirms the relevant MCP registration group
- **THEN** the setup SHALL replace that entry with the managed Streamable HTTP endpoint
- **AND** it SHALL NOT leave both the stale and the managed entry registered

### Requirement: The JetBrains MCP endpoint is Streamable HTTP

The `jetbrains` endpoint SHALL be `/stream`, the plugin's Streamable HTTP transport. The plugin also serves the deprecated SSE transport at `/sse`; managed entries SHALL NOT use it, so that all four agents reuse the existing Streamable HTTP registration paths and no agent carries a second transport shape.

#### Scenario: Managed entry carries no SSE transport

- **WHEN** the install script, OpenCode configuration, and Junie merge template are inspected
- **THEN** no managed `jetbrains` entry SHALL declare an `sse` transport or a `/sse` URL

### Requirement: JetBrains MCP availability is bound to a running IDE

The `jetbrains` server SHALL be documented as a local service whose lifetime is the IDE process, not a remote always-on endpoint. A connection failure while WebStorm is closed SHALL be expected behavior rather than a misconfiguration, and SHALL NOT affect other MCP server connections.

#### Scenario: WebStorm is not running

- **WHEN** WebStorm is closed and an agent lists its MCP servers
- **THEN** `jetbrains` SHALL report a connection failure
- **AND** no error SHALL affect other MCP server connections

### Requirement: The IDE-side MCP server is enabled by hand

Enabling the IDE-side server SHALL remain outside chezmoi's scope: the JetBrains IDE configuration is not managed by this repository. Documentation SHALL state the one-time manual prerequisite and SHALL NOT imply that `chezmoi apply` performs it.

#### Scenario: Manual prerequisite is printed

- **WHEN** the install script reaches the manual instructions section
- **THEN** it SHALL include a line noting that `jetbrains` MCP requires Settings → Tools → MCP Server enabled in the JetBrains IDE
- **AND** it SHALL note that the IDE must be running for the server to answer

#### Scenario: IDE settings are not managed

- **WHEN** the chezmoi source state is inspected
- **THEN** it SHALL contain no JetBrains IDE settings, `.vmoptions`, or MCP-server enablement file
- **AND** the port SHALL be consumed as the plugin's WebStorm default rather than forced by a managed IDE option

### Requirement: JetBrains MCP has no local update lifecycle

The `jetbrains` server SHALL be classified as an IDE-provided local service. The setup SHALL NOT install a local package, store a credential, add a Renovate pin, or add an `update-extra` step for it. Its version SHALL be owned by the JetBrains IDE release that bundles the plugin.

#### Scenario: Update mechanisms are inspected

- **WHEN** the install script, Renovate configuration, and `update-extra` workflow are inspected
- **THEN** `jetbrains` SHALL appear only as MCP configuration and documentation
- **AND** no local JetBrains MCP update action SHALL exist

### Requirement: IBKR MCP is registered for Claude Code under the fixed name ibkr

The install script SHALL register Interactive Brokers' official MCP server through the `MCP_HTTP_SERVERS` array. The registration SHALL use the name `ibkr`, the `http` transport and the URL `https://api.ibkr.com/v1/api/mcp-public`, and SHALL go through the group's existing loop, which runs `claude mcp add --scope user --transport http ibkr https://api.ibkr.com/v1/api/mcp-public`.

#### Scenario: Claude Code has IBKR

- **WHEN** the user confirms the Claude Code MCP registration group during `chezmoi apply`
- **THEN** `claude mcp get ibkr` SHALL report an HTTP server at `https://api.ibkr.com/v1/api/mcp-public`

#### Scenario: Re-running on a registered host is a no-op

- **WHEN** the install script runs on a host where `ibkr` is already registered at that URL
- **THEN** the script SHALL report it as already registered and SHALL NOT remove or re-add it
- **AND** the user's existing IBKR OAuth grant SHALL be left in place

### Requirement: The server name ibkr is a contract

The server name SHALL be exactly `ibkr`. It is a contract with two consumers:

- The read identifiers required by the `stonks` plugin in the `daily-agentic-task-force` marketplace are `mcp__ibkr__get_account_positions` and `mcp__ibkr__get_account_orders`.
- The deny rules in `claude-user-preferences` target the three IBKR order-changing tools.

Under any other name the plugin cannot find its tools, and the deny rules match nothing, which would leave the order tools callable.

#### Scenario: Tool identifiers follow the server name

- **WHEN** the server is connected in a Claude Code session
- **THEN** its tools SHALL be exposed as `mcp__ibkr__<tool>`, including `mcp__ibkr__get_account_positions`, `mcp__ibkr__get_account_orders`, `mcp__ibkr__submit_order`, `mcp__ibkr__modify_order` and `mcp__ibkr__cancel_order`

### Requirement: Renaming the IBKR server moves its deny rules

A change that renames the server SHALL move every IBKR deny rule in the same change.

#### Scenario: Renaming the server carries both deny rules

- **WHEN** a change replaces the `ibkr` name in `MCP_HTTP_SERVERS`
- **THEN** the same change SHALL replace all three IBKR rules in `permissions.deny`, listed in `claude-user-preferences`, with their identifiers under the new name

### Requirement: IBKR MCP is not registered in other coding agents

The `ibkr` server SHALL be available to Claude Code only. It SHALL NOT be added to `CODEX_HTTP_MCP_SERVERS`, to the `mcp` object of `dot_config/opencode/opencode.jsonc`, or to `~/.junie/mcp/mcp.json`. The guard that stops order placement is a Claude Code permission rule, and the other three agents would reach the same account without it. The server's only consumer, the `stonks` plugin, is a Claude Code plugin.

#### Scenario: Other agents have no IBKR entry

- **WHEN** `CODEX_HTTP_MCP_SERVERS`, `dot_config/opencode/opencode.jsonc` and the Junie merge template are inspected
- **THEN** none of them SHALL contain an entry named `ibkr` or an entry pointing at `https://api.ibkr.com/v1/api/mcp-public`

#### Scenario: Parity gap is recorded

- **WHEN** `.agents/skills/sync-agent-config/parity.md` is read
- **THEN** it SHALL contain an `IBKR MCP` row whose Codex, OpenCode and Junie cells are `none`, with a note giving the missing order-placement deny as the reason

### Requirement: IBKR MCP authenticates through OAuth on first use with no stored credential

The `ibkr` registration SHALL carry no header, client ID, client secret, token or account identifier. The install script SHALL NOT pass `--header`, `--client-id`, `--client-secret` or `--callback-port` for it. Access SHALL be granted by the user through IBKR's own OAuth flow on first use, started from `/mcp` inside Claude Code. That flow covers:

- IBKR's login screen, including its second factor;
- acceptance of IBKR's AI-integration agreements;
- the choice of one account.

#### Scenario: IBKR tools are unavailable until authenticated

- **WHEN** `ibkr` is registered but the user has not completed its OAuth flow on that machine
- **THEN** IBKR tool calls SHALL fail with an authentication error
- **AND** no other MCP server connection SHALL be affected

### Requirement: The IBKR grant stays in Claude Code's storage

The IBKR OAuth grant SHALL stay in Claude Code's own credential storage, outside the chezmoi source state and outside the age-encrypted files.

#### Scenario: No credential enters the repository

- **WHEN** the install script, the settings template, the README, the manual and the rest of the chezmoi source tree are inspected
- **THEN** they SHALL contain no IBKR token, client secret, account number or header for the `ibkr` server

### Requirement: The manual section covers IBKR authentication

The "Manual Installation Required" section of the install script SHALL include an IBKR line that names all of the following:

- `/mcp` as the place to authenticate `ibkr`;
- the login, agreement and account-choice steps;
- revocation under Client Portal → Settings → Manage Third-Party Consents;
- the fact that IBKR's submit, modify and cancel order tools are denied.

#### Scenario: Manual instructions cover IBKR authentication

- **WHEN** the install script reaches the manual instructions section on macOS
- **THEN** it SHALL print a line stating that the IBKR MCP requires OAuth authentication through `/mcp`
- **AND** the line SHALL name IBKR's login and AI agreements, the single-account choice, the Manage Third-Party Consents revocation path, and all three denied IBKR tools

### Requirement: IBKR MCP has no local update lifecycle

The `ibkr` server SHALL be classified as a provider-managed remote service. The setup SHALL NOT install a local package, store a credential, add a Renovate pin, or add an `update-extra` step for it. Its tool set and output shapes are owned by Interactive Brokers.

#### Scenario: Update mechanisms are inspected

- **WHEN** the install script, Renovate configuration, and `update-extra` workflow are inspected
- **THEN** `ibkr` SHALL appear only as MCP configuration and documentation
- **AND** no local IBKR MCP update action SHALL exist

### Requirement: Inbox transport matches each agent's supported integration

The setup SHALL provide Inbox through existing Plannotator plugins for Claude Code and OpenCode, and through a user-scope stdio server named `plannotator-inbox` for Codex and Junie. Stdio registrations SHALL use an absolute Plannotator binary path with arguments `inbox`, `mcp`. The native integrations SHALL NOT gain a redundant stdio connection from this setup.

#### Scenario: Native plugin hosts

- **WHEN** Claude Code or OpenCode is configured for Inbox
- **THEN** setup SHALL reuse `plannotator@plannotator` or `@plannotator/opencode@latest`, respectively
- **AND** documentation SHALL name the installed guide's host/version prerequisites and the OpenCode activation preference

#### Scenario: Codex connection is absent

- **WHEN** Codex and an Inbox-capable Plannotator binary are available, no Inbox server exists and the registration group is accepted
- **THEN** setup SHALL run `codex mcp add plannotator-inbox -- <absolute-binary> inbox mcp`
- **AND** it SHALL verify the result through Codex's JSON output without managing `~/.codex/config.toml` as a whole

#### Scenario: Junie connection is absent

- **WHEN** chezmoi applies Junie's configuration and the supported Plannotator binary is available
- **THEN** `~/.junie/mcp/mcp.json` SHALL receive `mcpServers.plannotator-inbox` with `command` set to the absolute binary and `args` set to `["inbox", "mcp"]`
- **AND** unrelated server entries and top-level values SHALL remain intact

### Requirement: Inbox registration preserves existing choices

Inbox reconciliation SHALL skip matching connections, preserve disabled or conflicting entries and warn about conflicts instead of replacing them. Missing prerequisites or invalid discovery output SHALL leave existing state untouched and report incomplete setup. Repeating a successful setup SHALL make no additional registrations.

#### Scenario: Matching entry already exists

- **WHEN** Codex or Junie already runs the resolved binary with `inbox mcp`
- **THEN** setup SHALL report it as already configured and preserve its other client options

#### Scenario: Conflict or explicit opt-out

- **WHEN** `plannotator-inbox` is disabled or points to another command or transport
- **THEN** setup SHALL preserve it and report the action that requires user review
- **AND** it SHALL NOT remove, re-add or re-enable the entry automatically

#### Scenario: Client discovery fails

- **WHEN** Codex returns unreadable JSON or Junie's configuration is malformed
- **THEN** setup SHALL report the failure without overwriting client configuration

#### Scenario: Prerequisite missing

- **WHEN** Plannotator is unavailable or incompatible, or the applicable registration CLI is unavailable
- **THEN** setup SHALL skip that registration with an actionable warning
- **AND** it SHALL continue unrelated setup groups

### Requirement: Inbox ownership and parity are explicit

The parity documentation SHALL record transport, activation, configuration ownership and reply delivery for Claude Code, Codex, OpenCode and Junie. Agent instructions and MCP support SHALL be evaluated separately so an unsupported note-installation path does not become a false MCP capability gap.

#### Scenario: Parity is reviewed

- **WHEN** the Inbox parity row is read
- **THEN** all four agents SHALL have concrete integration surfaces and delivery behavior
- **AND** Junie's supported stdio transport SHALL be distinguished from the absence of a Junie ID in Plannotator's note installer

### Requirement: OpenCode v2 migration preserves managed behavior

The setup SHALL use native OpenCode v2 configuration for the existing managed server and project settings, preserving model selection, shell, formatter, permission rules (force-push denies follow allows), retained plugin sources and every MCP endpoint. It SHALL merge only the declared theme and scrolling settings into private CLI configuration while preserving unrelated runtime preferences.

#### Scenario: Server and project configuration are converted

- **WHEN** legacy OpenCode config is converted to native v2 fields
- **THEN** normalized configuration SHALL retain the same permission rules and MCP server definitions, with force-push denies after shell allows and DCP removed from the retained plugins
- **AND** no redundant Inbox MCP entry or new permission grant SHALL appear

#### Scenario: Existing CLI preferences are present

- **WHEN** chezmoi applies the v2 CLI settings
- **THEN** it SHALL set `theme.name` to `catppuccin-macchiato` and `scroll.acceleration` to true while preserving unrelated settings and nested options
- **AND** malformed input or a failed merge SHALL leave the live file unchanged, with missing uv reported as a prerequisite skip

#### Scenario: Native plugin verification

- **WHEN** OpenCode reloads the migrated configuration
- **THEN** the existing Plannotator plugin and native Inbox tool SHALL be discoverable
- **AND** runtime credentials and session state SHALL remain outside Git

### Requirement: PostHog MCP is provided by the Claude Code plugin, not the install-script registry

For Claude Code, the PostHog MCP server SHALL reach the machine exclusively through the `posthog@claude-plugins-official` plugin, which ships its own http MCP definition (`https://mcp.posthog.com/mcp`, header `x-posthog-mcp-consumer: plugin`) and exposes it under the plugin scope as `plugin:posthog:posthog`. The `MCP_HTTP_SERVERS` array in `run_onchange_install-packages.sh.tmpl` SHALL NOT contain a `posthog` entry, and the install script SHALL NOT run `claude mcp add --scope user` for PostHog.

#### Scenario: Install script template has no posthog MCP entry

- **WHEN** reading the `MCP_STDIO_SERVERS` and `MCP_HTTP_SERVERS` arrays in `run_onchange_install-packages.sh.tmpl`
- **THEN** neither array SHALL contain an entry named `posthog`

### Requirement: PostHog MCP is connected only once

For Claude Code, PostHog SHALL NOT be registered both through its plugin and at user scope. Registering it in both places would connect the same server twice in every session (its single `exec` dispatcher tool as `mcp__posthog__exec` alongside `mcp__plugin_posthog_posthog__exec`) and require two independent OAuth logins against the same account, for no extra capability.

#### Scenario: PostHog appears only under the plugin scope

- **WHEN** the plugin is installed and enabled and the user runs `claude mcp list`
- **THEN** PostHog SHALL appear once, as the plugin-scoped server `plugin:posthog:posthog`
- **AND** no user-scoped `posthog` server SHALL be present in `~/.claude.json`

#### Scenario: Registered server count is unchanged

- **WHEN** the install script completes the MCP servers group after this change
- **THEN** the number of servers it registers via `claude mcp add --scope user` SHALL be identical to before the change
- **AND** the pre-scan summary count SHALL NOT include PostHog

### Requirement: PostHog MCP server is registered globally in OpenCode config

`dot_config/opencode/opencode.jsonc` SHALL contain a `posthog` entry in its `mcp` object using the OpenCode remote MCP format: `type: "remote"`, `url: "https://mcp.posthog.com/mcp"`, `enabled: true`. OpenCode does not consume Claude Code plugins, so this entry is the only way PostHog reaches OpenCode; it follows the same `remote` shape already used for `gh_grep` in the project-level OpenCode config.

#### Scenario: PostHog MCP server present in OpenCode config after chezmoi apply

- **WHEN** `chezmoi apply` is run on a new machine
- **THEN** `~/.config/opencode/opencode.jsonc` SHALL contain an `mcp` object with a `posthog` entry of type `"remote"`, url `"https://mcp.posthog.com/mcp"`, and `enabled: true`

#### Scenario: OpenCode PostHog entry does not affect existing config keys

- **WHEN** `chezmoi apply` deploys the updated OpenCode config
- **THEN** the `model`, `tui`, `plugin`, `formatter`, and `permission` keys SHALL remain unchanged
- **AND** the existing `expect` entry inside `mcp` SHALL remain unchanged

#### Scenario: No credentials stored in the config

- **WHEN** reading the `posthog` entry in `dot_config/opencode/opencode.jsonc`
- **THEN** it SHALL contain no API key, personal access token, or `headers` block carrying a secret
- **AND** access SHALL be obtained through the OAuth flow at first use instead

### Requirement: Manual instructions cover PostHog authentication

The "Manual Installation Required" section of `run_onchange_install-packages.sh.tmpl` SHALL note that the PostHog MCP requires OAuth authentication, naming the entry point for each client: `/mcp` → `plugin:posthog:posthog` in Claude Code, and `opencode mcp auth` in OpenCode.

#### Scenario: Manual auth instructions printed for PostHog

- **WHEN** the install script reaches the manual instructions section
- **THEN** it SHALL include a line stating that the PostHog MCP requires OAuth authentication
- **AND** the line SHALL name both `/mcp` (Claude Code, under `plugin:posthog:posthog`) and `opencode mcp auth` (OpenCode)

#### Scenario: PostHog tools are unavailable until authenticated

- **WHEN** the plugin is installed and the OpenCode entry deployed, but the OAuth flow has not been completed
- **THEN** PostHog tool calls SHALL fail with an authentication error
- **AND** no other MCP server connection SHALL be affected

### Requirement: Sentry MCP server is registered globally in OpenCode config

`dot_config/opencode/opencode.jsonc` SHALL contain a `sentry` entry inside its `mcp` object, using the OpenCode remote MCP format: `type: "remote"`, `url: "https://mcp.sentry.dev/mcp"`, and `enabled: true`. No headers and no `oauth` key SHALL be set — OpenCode performs OAuth discovery with PKCE and Dynamic Client Registration automatically for remote servers.

#### Scenario: Sentry MCP server present in OpenCode config after chezmoi apply

- **WHEN** `chezmoi apply` is run on a new machine
- **THEN** `~/.config/opencode/opencode.jsonc` SHALL contain an `mcp` object with a `sentry` entry of type `"remote"`, url `"https://mcp.sentry.dev/mcp"`, and `enabled: true`

#### Scenario: Existing expect server is preserved

- **WHEN** `chezmoi apply` deploys the updated OpenCode config
- **THEN** the `expect` entry SHALL remain in the `mcp` object unchanged

#### Scenario: OpenCode MCP section does not affect existing config keys

- **WHEN** `chezmoi apply` deploys the updated OpenCode config
- **THEN** the `model`, `tui`, `plugin`, `formatter`, and `permission` keys SHALL remain unchanged

#### Scenario: OAuth sign-in for the remote server

- **WHEN** the user runs `opencode mcp auth sentry`
- **THEN** OpenCode SHALL start the OAuth flow against `https://mcp.sentry.dev/mcp` and store the credentials outside the dotfiles repo
- **AND** no token SHALL be committed to the repository or added to the age-encrypted file

#### Scenario: Server can be turned off without removing the entry

- **WHEN** the user sets `enabled: false` on the `sentry` entry
- **THEN** OpenCode SHALL NOT connect to the server and its tools SHALL NOT be loaded into context

### Requirement: Sentry MCP is provided by the Claude Code plugin, not the install script

For Claude Code, the Sentry MCP server SHALL be provided exclusively by the `sentry-mcp@sentry-mcp` plugin, which ships its own `.mcp.json`. Therefore `run_onchange_install-packages.sh.tmpl` SHALL NOT contain any `sentry` entry in `MCP_STDIO_SERVERS` or `MCP_HTTP_SERVERS`, and the server counts of that group SHALL be unchanged by this capability.

#### Scenario: Install script arrays contain no Sentry entry

- **WHEN** reading `run_onchange_install-packages.sh.tmpl`
- **THEN** neither `MCP_STDIO_SERVERS` nor `MCP_HTTP_SERVERS` SHALL contain an entry whose name is `sentry`
- **AND** the group's `TOTAL_MCP` count SHALL be unchanged

#### Scenario: No user-scope Sentry server in Claude config

- **WHEN** the install script has run to completion on a machine with `claude` and `jq` available
- **THEN** `jq '.mcpServers.sentry' ~/.claude.json` SHALL yield `null`
- **AND** `claude mcp list --scope user` SHALL NOT list a `sentry` server

### Requirement: Sentry MCP is connected only once

For Claude Code, the Sentry endpoint SHALL NOT be registered at user scope. Registering it through `claude mcp add --scope user` would open a second connection to `https://mcp.sentry.dev/mcp` and load a duplicate copy of the Sentry toolset into context.

#### Scenario: Exactly one Sentry server visible in a session

- **WHEN** the user runs `/mcp` inside a Claude Code session with the plugin installed and enabled
- **THEN** exactly one Sentry server SHALL be listed, namely `plugin:sentry-mcp:sentry`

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
