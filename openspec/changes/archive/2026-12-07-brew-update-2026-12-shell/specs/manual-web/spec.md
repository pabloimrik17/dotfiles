## MODIFIED Requirements

### Requirement: 15 content sections

The manual SHALL contain these sections in order:

1. Terminal (Ghostty), 2. Navigation & Search, 3. Files & Viewing, 4. Git, 5. Worktrees, 6. Package Managers, 7. Shell Productivity, 8. Brew, 9. Docker, 10. macOS Integration, 11. Claude Code, 12. OpenCode, 13. Codex, 14. Junie, 15. Agent Sessions

Each section SHALL reflect current shipped tool capabilities. The Codex section SHALL describe the narrowly managed DeepWiki and Linear MCP registrations without claiming that chezmoi owns the rest of Codex preferences or runtime state. The Junie section SHALL document the managed user-scope DeepWiki and Linear MCP entries, mark Linear access as not currently supported, explain the reproduced OAuth token-exchange failure, and provide a future revalidation path.

#### Scenario: Atuin section includes AI and daemon

- **WHEN** user views the Navigation & Search section
- **THEN** the atuin note SHALL say that on macOS the daemon runs as a launchd agent and that it records history, without claiming an in-memory search index
- **AND** the atuin table SHALL NOT list `?`, `atuin ai` or `TERMINAL.md`, which atuin 18.25 removed

#### Scenario: Delta section includes subcommands

- **WHEN** user views the Git section under "Other git tools"
- **THEN** the delta entry SHALL mention external subcommand support (`delta rg`, `delta diff`)

#### Scenario: Lazygit section includes filtering and worktree visibility

- **WHEN** user views the Git section under "Other git tools"
- **THEN** the lazygit entry SHALL mention file view filtering and worktree branch visibility

#### Scenario: Worktrunk hooks section reflects renamed hooks

- **WHEN** user views the Worktrees section under "Hooks"
- **THEN** the hook table SHALL list `pre-start` (not `post-create`) with its description
- **AND** the hook table SHALL list `pre-remove` for settings sync back

#### Scenario: Worktrunk commands section includes new commands

- **WHEN** user views the Worktrees section under "Commands"
- **THEN** the commands table SHALL include `wt step <alias>` for custom step aliases and `wt merge --no-ff` for semi-linear merge history

#### Scenario: Codex section reflects shipped behavior

- **WHEN** user views Section 13 (Codex)
- **THEN** it documents standalone installation, first-run authentication, self-updating, completion generation, `AGENTS.md`, `.agents/skills` discovery, DeepWiki registration, and Linear MCP registration, login, and verification
- **AND** it explains that other Codex preferences and runtime state remain Codex-owned

#### Scenario: Junie section reflects shipped behavior

- **WHEN** user views Section 14 (Junie)
- **THEN** it documents `~/.junie/mcp/mcp.json`, the credential-free DeepWiki and Linear endpoint preconfiguration, and the attempted Linear `/mcp` authorization flow
- **AND** it labels Junie as not currently supported because Linear OAuth returns `Client must not use multiple authentication methods`
- **AND** it reserves connection and functional verification instructions for a future Junie release that completes OAuth successfully

#### Scenario: Agent Sessions remains last

- **WHEN** user inspects the sidebar or page content order
- **THEN** Agent Sessions is Section 15 and follows Junie

#### Scenario: All sections present

- **WHEN** the manual is loaded
- **THEN** all 15 sections are present in the sidebar and in the page content
