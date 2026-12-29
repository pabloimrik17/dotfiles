# Capability: claude-user-preferences

## Purpose

Claude Code user preference flags managed by chezmoi -- behavioral settings that customize the Claude Code experience.

## Requirements

### Requirement: Extended thinking is always enabled

The managed key set SHALL include `"alwaysThinkingEnabled": true` as a top-level key in `dot_claude/modify_settings.json.tmpl`.

#### Scenario: Template includes alwaysThinkingEnabled

- **WHEN** chezmoi applies `dot_claude/modify_settings.json.tmpl`
- **THEN** `~/.claude/settings.json` SHALL contain `"alwaysThinkingEnabled": true`

### Requirement: Voice mode is enabled

The managed key set SHALL include `"voiceEnabled": true` as a top-level key in `dot_claude/modify_settings.json.tmpl`.

#### Scenario: Template includes voiceEnabled

- **WHEN** chezmoi applies `dot_claude/modify_settings.json.tmpl`
- **THEN** `~/.claude/settings.json` SHALL contain `"voiceEnabled": true`

### Requirement: Dangerous mode permission prompt is skipped

The managed key set SHALL include `"skipDangerousModePermissionPrompt": true` as a top-level key in `dot_claude/modify_settings.json.tmpl`.

#### Scenario: Template includes skipDangerousModePermissionPrompt

- **WHEN** chezmoi applies `dot_claude/modify_settings.json.tmpl`
- **THEN** `~/.claude/settings.json` SHALL contain `"skipDangerousModePermissionPrompt": true`

### Requirement: Auto permission prompt is skipped

The managed key set SHALL include `"skipAutoPermissionPrompt": true` as a top-level key in `dot_claude/modify_settings.json.tmpl`.

#### Scenario: Template includes skipAutoPermissionPrompt

- **WHEN** chezmoi applies `dot_claude/modify_settings.json.tmpl`
- **THEN** `~/.claude/settings.json` SHALL contain `"skipAutoPermissionPrompt": true`

### Requirement: Effort level is set to xhigh

The managed key set SHALL include `"effortLevel": "xhigh"` as a top-level key in `dot_claude/modify_settings.json.tmpl`. The value MUST be the lowercase string `"xhigh"`; other casings (e.g., `"xHigh"`, `"XHIGH"`) are not accepted by the Claude Code settings schema and are normalized to `"high"`.

#### Scenario: Template includes lowercase xhigh effortLevel

- **WHEN** chezmoi applies `dot_claude/modify_settings.json.tmpl`
- **THEN** `~/.claude/settings.json` SHALL contain `"effortLevel": "xhigh"`

#### Scenario: Mixed-case value is not used

- **WHEN** the chezmoi template is read
- **THEN** the `effortLevel` value SHALL match the literal lowercase string `"xhigh"` and SHALL NOT be `"xHigh"` or any other casing

### Requirement: Default permission mode is auto

The managed key set SHALL include `"defaultMode": "auto"` inside the `permissions` object in `dot_claude/modify_settings.json.tmpl`. Because Claude Code (v2.1.142+) ignores `permissions.defaultMode: "auto"` set in project or local settings, this rule MUST live in the user-scope source, which materializes `~/.claude/settings.json`.

#### Scenario: Template sets auto as the default permission mode

- **WHEN** chezmoi applies `dot_claude/modify_settings.json.tmpl`
- **THEN** the `permissions` object in `~/.claude/settings.json` SHALL contain `"defaultMode": "auto"`

#### Scenario: New session starts in auto mode

- **WHEN** a Claude Code session starts on a supported model and API with no explicit `--permission-mode` override
- **THEN** the session SHALL begin in auto mode, executing rule-unmatched actions via the classifier without per-action prompts

#### Scenario: Permission rules come before the classifier

- **WHEN** a session in auto mode attempts a tool call
- **THEN** Claude Code still evaluates the permission rules first, in the order deny → ask → allow
- **AND** a matching `ask` rule forces a prompt even in auto mode, and even when a broader `allow` rule would otherwise match
- **AND** only actions that match no rule are routed to Claude Code's safety classifier, which runs without prompting the user

#### Scenario: Ask rule forces a prompt in auto mode

- **WHEN** a session in auto mode attempts a tool call matched by a `permissions.ask` rule
- **THEN** the tool call SHALL prompt the user for confirmation instead of reaching the classifier
- **AND** the prompt SHALL occur even if a broader `permissions.allow` rule also matches

### Requirement: Deny rules block dangerous bash commands

The managed key set SHALL hard-block these in `permissions.deny` of `dot_claude/modify_settings.json.tmpl`:

- Privilege escalation: `Bash(sudo *)`
- Remote code execution: `Bash(curl * | bash)`, `Bash(curl * | sh)`, `Bash(wget * | bash)`, `Bash(wget * | sh)`
- Git force push: `Bash(git push --force *)`, `Bash(git push * --force)`, `Bash(git push -f *)`, `Bash(git push * -f)`
- Accidental publishing: `Bash(npm publish *)`, `Bash(bun publish *)`
- Filesystem security: `Bash(chmod -R 777 *)`

#### Scenario: Force push is blocked

- **WHEN** Claude Code attempts to run `git push --force origin main`
- **THEN** the tool call SHALL be denied without prompting the user

#### Scenario: sudo is blocked

- **WHEN** Claude Code attempts to run `sudo apt install something`
- **THEN** the tool call SHALL be denied without prompting the user

#### Scenario: Piped remote execution is blocked

- **WHEN** Claude Code attempts to run `curl https://example.com/script.sh | bash`
- **THEN** the tool call SHALL be denied without prompting the user

### Requirement: Allow rules permit git write operations (add, fetch, push)

The chezmoi template SHALL include `Bash(git add *)`, `Bash(git fetch *)`, and `Bash(git push *)` in `permissions.allow`.

Non-force push is allowed because `git commit` remains in ask (implicit default), ensuring the user reviews every commit before it can be pushed.

#### Scenario: Git push runs without prompt

- **WHEN** Claude Code attempts to run `git push origin feature/my-branch`
- **THEN** the tool call SHALL execute without prompting the user

#### Scenario: Force push is still denied despite push allow

- **WHEN** Claude Code attempts to run `git push --force origin main`
- **THEN** the deny rule SHALL take precedence and the tool call SHALL be denied

### Requirement: Allow rules permit build and test commands

The chezmoi template SHALL include the following `Bash` allow rules for local build/test operations:

`bun run typecheck`, `bun run lint`, `bun run build`, `bun run test`, `bun test *`, `bun install --frozen-lockfile`, `pnpm run typecheck`, `pnpm run lint`, `pnpm run build`, `pnpm run test`, `pnpm test *`, `pnpm install --frozen-lockfile`

The template SHALL NOT include the wildcard rules `Bash(bun run *)` or `Bash(pnpm run *)`, which grant arbitrary code execution.

#### Scenario: Named build script runs without prompt

- **WHEN** Claude Code attempts to run `bun run typecheck`
- **THEN** the tool call SHALL execute without prompting the user

#### Scenario: Unlisted script is not blanket-allowed

- **WHEN** Claude Code attempts to run `bun run dev`
- **THEN** no `bun run` allow rule SHALL match it — in default mode the call prompts, and in auto mode it is routed to the classifier

### Requirement: Allow rules permit version check commands

The chezmoi template SHALL include `Bash(bun --version)` and `Bash(npm --version)` in `permissions.allow`. `node --version` is omitted because Claude Code auto-allows it as a built-in read-only exact form.

#### Scenario: Version check runs without prompt

- **WHEN** Claude Code attempts to run `bun --version`
- **THEN** the tool call SHALL execute without prompting the user

### Requirement: Allow rules permit chezmoi read-only commands

The chezmoi template SHALL include the following `Bash` allow rules for chezmoi read operations:

`chezmoi cat *`, `chezmoi diff *`, `chezmoi managed *`, `chezmoi source-path *`, `chezmoi status *`, `chezmoi data *`, `chezmoi execute-template *`

#### Scenario: chezmoi status runs without prompt

- **WHEN** Claude Code attempts to run `chezmoi status`
- **THEN** the tool call SHALL execute without prompting the user

#### Scenario: chezmoi execute-template runs without prompt

- **WHEN** Claude Code attempts to run `chezmoi execute-template '{{ .chezmoi.os }}'`
- **THEN** the tool call SHALL execute without prompting the user

### Requirement: Allow rules permit package manager info commands

The chezmoi template SHALL include `Bash(brew info *)`, `Bash(brew list *)`, `Bash(brew outdated *)`, and `Bash(npm info *)` in `permissions.allow`.

#### Scenario: brew info runs without prompt

- **WHEN** Claude Code attempts to run `brew info git`
- **THEN** the tool call SHALL execute without prompting the user

### Requirement: Allow rules permit OpenSpec read commands

The chezmoi template SHALL include `Bash(openspec list *)`, `Bash(openspec status *)`, `Bash(openspec instructions *)`, `Bash(openspec validate *)`, and `Bash(openspec verify *)` in `permissions.allow`.

#### Scenario: openspec list runs without prompt

- **WHEN** Claude Code attempts to run `openspec list --json`
- **THEN** the tool call SHALL execute without prompting the user

#### Scenario: openspec validate runs without prompt

- **WHEN** Claude Code attempts to run `openspec validate my-change --strict`
- **THEN** the tool call SHALL execute without prompting the user

### Requirement: Allow rules permit worktrunk read commands

The chezmoi template SHALL include `Bash(wt list *)`, `Bash(wt config *)`, and `Bash(wt --help)` in `permissions.allow`. The `wt --help` rule SHALL match the bare `wt --help` invocation; it SHALL NOT carry a trailing wildcard, which would require an argument after `--help` and never match.

#### Scenario: wt list runs without prompt

- **WHEN** Claude Code attempts to run `wt list`
- **THEN** the tool call SHALL execute without prompting the user

#### Scenario: bare wt --help runs without prompt

- **WHEN** Claude Code attempts to run `wt --help`
- **THEN** the tool call SHALL execute without prompting the user

### Requirement: Allow rules permit GitHub CLI commands

The chezmoi template SHALL include `Bash(gh issue *)`, `Bash(gh pr *)`, `Bash(gh repo *)`, and `Bash(gh search *)` in `permissions.allow`. The template SHALL NOT include `Bash(gh api *)`: read-only `gh api` GET calls are auto-allowed by Claude Code's built-in detection, whereas a broad rule would also permit silent `gh api -X POST|DELETE` mutations.

#### Scenario: gh pr list runs without prompt

- **WHEN** Claude Code attempts to run `gh pr list`
- **THEN** the tool call SHALL execute without prompting the user

#### Scenario: gh search runs without prompt

- **WHEN** Claude Code attempts to run `gh search code "needle"`
- **THEN** the tool call SHALL execute without prompting the user

#### Scenario: gh api write is not allowlisted

- **WHEN** Claude Code attempts to run `gh api -X DELETE repos/owner/repo/issues/comments/1`
- **THEN** no allow rule SHALL match and the tool call SHALL fall through to the default ask

### Requirement: Allow rules permit Claude Code CLI commands

The chezmoi template SHALL include `Bash(claude mcp *)`, `Bash(claude plugin *)`, `Bash(claude skill *)`, and `Bash(claude skills *)` in `permissions.allow`.

#### Scenario: claude plugin list runs without prompt

- **WHEN** Claude Code attempts to run `claude plugin list`
- **THEN** the tool call SHALL execute without prompting the user

### Requirement: WebSearch is allowed

The chezmoi template SHALL include `WebSearch` in `permissions.allow`.

#### Scenario: WebSearch runs without prompt

- **WHEN** Claude Code attempts a web search
- **THEN** the tool call SHALL execute without prompting the user

### Requirement: WebFetch domain allowlist for universal dev resources

The chezmoi template SHALL include the following `WebFetch` domain allow rules in `permissions.allow`:

- `WebFetch(domain:github.com)`
- `WebFetch(domain:raw.githubusercontent.com)`
- `WebFetch(domain:docs.anthropic.com)`
- `WebFetch(domain:api.anthropic.com)`
- `WebFetch(domain:www.npmjs.com)`
- `WebFetch(domain:registry.modelcontextprotocol.io)`
- `WebFetch(domain:skills.sh)`
- `WebFetch(domain:deepwiki.com)`
- `WebFetch(domain:opencode.ai)`

#### Scenario: GitHub fetch runs without prompt

- **WHEN** Claude Code attempts to fetch content from `github.com`
- **THEN** the tool call SHALL execute without prompting the user

#### Scenario: Unknown domain prompts

- **WHEN** Claude Code attempts to fetch content from `example.com`
- **THEN** the tool call SHALL prompt the user for confirmation

### Requirement: MCP read-only tools are allowed

The chezmoi template SHALL allow in `permissions.allow` the read-only tools of the context7, episodic-memory, knip, eslint, memory, gh_grep and Sentry MCP servers that the scenario "The allow rules" lists. The Sentry rules use the plugin-namespaced prefix `mcp__plugin_sentry-mcp_sentry__` because the server is provided by the `sentry-mcp@sentry-mcp` plugin rather than registered at user scope.

#### Scenario: context7 doc lookup runs without prompt

- **WHEN** Claude Code attempts to call `mcp__context7__query-docs`
- **THEN** the tool call SHALL execute without prompting the user

#### Scenario: Sentry issue search runs without prompt

- **WHEN** Claude Code attempts to call `mcp__plugin_sentry-mcp_sentry__search_issues`
- **THEN** the tool call SHALL execute without prompting the user

#### Scenario: The allow rules

- **WHEN** the chezmoi template is rendered
- **THEN** `permissions.allow` SHALL include these MCP tool rules:
    - `mcp__context7__resolve-library-id`
    - `mcp__context7__query-docs`
    - `mcp__plugin_episodic-memory_episodic-memory__search`
    - `mcp__plugin_episodic-memory_episodic-memory__read`
    - `mcp__knip__knip-run`
    - `mcp__knip__knip-docs`
    - `mcp__eslint__lint-files`
    - `mcp__memory__read_graph`
    - `mcp__memory__search_nodes`
    - `mcp__memory__open_nodes`
    - `mcp__gh_grep__searchGitHub`
    - `mcp__plugin_sentry-mcp_sentry__find_organizations`
    - `mcp__plugin_sentry-mcp_sentry__find_projects`
    - `mcp__plugin_sentry-mcp_sentry__get_sentry_resource`
    - `mcp__plugin_sentry-mcp_sentry__search_events`
    - `mcp__plugin_sentry-mcp_sentry__search_issues`
    - `mcp__plugin_sentry-mcp_sentry__search_sentry_tools`

### Requirement: MCP write tools are not pre-approved

MCP write tools (memory create/delete, playwright, chrome-devtools, and PostHog via `plugin:posthog:posthog`) SHALL NOT be in the allow list. They are not in `permissions.ask` either, so under `defaultMode: "auto"` they match no rule and are routed to the safety classifier, which runs without prompting. Bringing that class under explicit `ask` rules is a separate change.

#### Scenario: memory write prompts

- **WHEN** Claude Code attempts to call `mcp__memory__create_entities`
- **THEN** no deny, ask, or allow rule SHALL match
- **AND** in auto mode the tool call SHALL be routed to the safety classifier, which runs without prompting

### Requirement: The PostHog plugin prompts for its own writes

PostHog MCP tools SHALL NOT be pre-approved. Where a server multiplexes reads and writes through one tool name, forcing a prompt takes a `PreToolUse` hook instead of an `ask` rule. The PostHog plugin ships such a hook itself: it prompts on a curated write subset (feature-flag writes, deletes/destroys, experiment launch/ship-variant/reset, `survey-launch`, `workflows-enable`) and stays silent on routine create/update.

#### Scenario: PostHog tools are not pre-approved

- **WHEN** Claude Code attempts a PostHog MCP call through `plugin:posthog:posthog` that the plugin's own `PreToolUse` gate does not prompt on
- **THEN** no allow rule SHALL match
- **AND** the tool call SHALL be routed to the safety classifier rather than executed under a pre-approval

### Requirement: Sentry tools that write or use quota ask first

The Sentry tools that write or consume quota — `analyze_issue_with_seer` (starts a Seer run) and `execute_sentry_tool` (a generic dispatcher that can assign, resolve, or otherwise mutate Sentry state) — SHALL NOT be allowlisted, and SHALL additionally be listed in `permissions.ask`. Explicit `ask` rules are required rather than sufficient by omission: `permissions.defaultMode` is `auto`, so a tool matched by no rule is routed to the safety classifier, which runs without prompting.

#### Scenario: Sentry generic dispatcher prompts

- **WHEN** Claude Code attempts to call `mcp__plugin_sentry-mcp_sentry__execute_sentry_tool`
- **THEN** the `permissions.ask` rule SHALL match and the tool call SHALL prompt the user for confirmation
- **AND** the prompt SHALL occur even though the session is in auto mode

#### Scenario: Seer analysis prompts

- **WHEN** Claude Code attempts to call `mcp__plugin_sentry-mcp_sentry__analyze_issue_with_seer`
- **THEN** the `permissions.ask` rule SHALL match and the tool call SHALL prompt the user for confirmation
- **AND** no Seer run SHALL start, and no account quota SHALL be consumed, without that confirmation

#### Scenario: The ask rules

- **WHEN** the chezmoi template is rendered
- **THEN** `permissions.ask` SHALL include these Sentry rules:
    - `mcp__plugin_sentry-mcp_sentry__analyze_issue_with_seer`
    - `mcp__plugin_sentry-mcp_sentry__execute_sentry_tool`

### Requirement: The Sentry rules cover every functional tool

Every functional Sentry tool SHALL match one of these rules. Rules are evaluated deny → ask → allow, and a matching `ask` rule forces a prompt even in auto mode. The two ask rules complete the coverage of the eight functional tools the plugin exposes — six allowed, two prompted. The OAuth pair the server surfaces while unauthenticated — `mcp__plugin_sentry-mcp_sentry__authenticate` and `mcp__plugin_sentry-mcp_sentry__complete_authentication` — matches no rule and does not need one.

#### Scenario: Renamed plugin server degrades to the classifier

- **WHEN** an upstream release renames the plugin's internal server so the tool identifiers no longer start with `mcp__plugin_sentry-mcp_sentry__`
- **THEN** both the Sentry allow rules and the Sentry ask rules SHALL stop matching
- **AND** every Sentry tool call SHALL be routed to the auto-mode safety classifier instead
- **AND** the two mutation tools SHALL therefore lose their guaranteed prompt — the accepted failure mode of pinning rules to a plugin-namespaced prefix, which a rename makes visible in `/mcp` as a changed server name

### Requirement: DeepWiki read-only tools are allowed

The chezmoi-managed Claude Code settings SHALL include exact `permissions.allow` rules for the three public DeepWiki tools:

- `mcp__deepwiki__read_wiki_structure`
- `mcp__deepwiki__read_wiki_contents`
- `mcp__deepwiki__ask_question`

The settings SHALL NOT use an `mcp__deepwiki__*` wildcard.

#### Scenario: DeepWiki wiki structure lookup runs without prompt

- **WHEN** Claude Code calls `mcp__deepwiki__read_wiki_structure`
- **THEN** the tool call SHALL execute without prompting the user

#### Scenario: DeepWiki documentation read runs without prompt

- **WHEN** Claude Code calls `mcp__deepwiki__read_wiki_contents`
- **THEN** the tool call SHALL execute without prompting the user

#### Scenario: DeepWiki question runs without prompt

- **WHEN** Claude Code calls `mcp__deepwiki__ask_question`
- **THEN** the tool call SHALL execute without prompting the user

#### Scenario: Permission scope is exact

- **WHEN** the managed Claude Code allowlist is inspected
- **THEN** it SHALL contain the three exact rules above
- **AND** it SHALL NOT contain an `mcp__deepwiki__*` wildcard

### Requirement: Claude attribution is disabled in commits and pull requests

The managed key set SHALL include a top-level `attribution` object in `dot_claude/modify_settings.json.tmpl` with both `commit` and `pr` set to the empty string:

```json
"attribution": {
  "commit": "",
  "pr": ""
}
```

An empty `commit` string suppresses the entire commit attribution block, eliminating the `Co-Authored-By: Claude …` trailer and the `🤖 Generated with [Claude Code]…` line. An empty `pr` string removes the attribution line from pull request descriptions.

#### Scenario: Template includes empty attribution object

- **WHEN** chezmoi applies `dot_claude/modify_settings.json.tmpl`
- **THEN** `~/.claude/settings.json` SHALL contain an `attribution` object equal to `{"commit": "", "pr": ""}`

#### Scenario: Commit authored by Claude Code carries no attribution

- **WHEN** a Claude Code session running under the applied settings creates a git commit
- **THEN** the commit message SHALL NOT contain a `Co-Authored-By: Claude` trailer
- **AND** the commit message SHALL NOT contain a `🤖 Generated with [Claude Code]` line

#### Scenario: Pull request body carries no attribution

- **WHEN** a Claude Code session running under the applied settings opens a pull request
- **THEN** the pull request body SHALL NOT contain a `🤖 Generated with [Claude Code]` line

### Requirement: The deprecated attribution key is not used

The managed key set SHALL NOT use the deprecated boolean key `includeCoAuthoredBy`; `attribution` is the current, supported mechanism and supersedes it.

#### Scenario: Deprecated includeCoAuthoredBy key is absent

- **WHEN** the materialized output of `chezmoi cat dot_claude/modify_settings.json.tmpl` is parsed
- **THEN** the JSON SHALL NOT contain a top-level `includeCoAuthoredBy` key

### Requirement: User-preference keys are present with managed values

The chezmoi-managed settings SHALL declare the following user-preference top-level keys:

1. `alwaysThinkingEnabled`
2. `skipDangerousModePermissionPrompt`
3. `skipAutoPermissionPrompt`
4. `voiceEnabled`
5. `effortLevel`
6. `tui`

What this capability now requires is presence and value, not position.

#### Scenario: All five user-preference keys are present

- **WHEN** `chezmoi apply` has run
- **THEN** `~/.claude/settings.json` SHALL contain the five existing keys (`alwaysThinkingEnabled`, `skipDangerousModePermissionPrompt`, `skipAutoPermissionPrompt`, `voiceEnabled`, and `effortLevel`), each holding its managed value

#### Scenario: All six user-preference keys are present

- **WHEN** `chezmoi apply` has run successfully with the merge engine available
- **THEN** `~/.claude/settings.json` SHALL contain all six keys above, each holding its managed value

### Requirement: The order of the preference keys is not asserted

The order of these keys SHALL NOT be asserted. Key **order in the emitted file is no longer governed by this capability**. Under the merge contract defined by `claude-settings-merge`, the on-disk ordering is whatever the live file already uses, because Claude Code and Agent of Empires both rewrite this file and neither preserves a chezmoi-chosen order. Pinning a source order was attempted and does not survive: it produced an apply/rewrite loop rather than convergence.

#### Scenario: Ordering is not asserted

- **WHEN** another writer reorders the top-level keys of `~/.claude/settings.json`
- **AND** `chezmoi diff` runs
- **THEN** no difference SHALL be reported on the basis of key order alone

### Requirement: Workflow orchestration keys are managed

The chezmoi-managed settings SHALL set `enableWorkflows` to `true` and `workflowSizeGuideline` to `"large"`.

Both keys resolve from the merged settings chain, which takes precedence over the value stored in `~/.claude.json`. Managing them here makes them reproducible on a fresh machine, which the `~/.claude.json` store cannot be: that file also holds machine-local state (install identifiers, caches, per-project history) and is not chezmoi-manageable.

#### Scenario: Workflows are enabled on a fresh machine

- **WHEN** `chezmoi apply` runs on a machine with no prior Claude Code settings
- **THEN** `~/.claude/settings.json` SHALL contain `"enableWorkflows": true`

#### Scenario: Size guideline is pinned

- **WHEN** `chezmoi apply` has run
- **THEN** `~/.claude/settings.json` SHALL contain `"workflowSizeGuideline": "large"`

#### Scenario: The guideline becomes read-only in the settings UI

- **WHEN** `workflowSizeGuideline` is present in the settings chain
- **THEN** the corresponding `/config` row SHALL be non-editable, and changing the value SHALL require editing the dotfile

#### Scenario: Neither key is lost to an apply

- **WHEN** Claude Code has written either key into the live file
- **AND** `chezmoi apply` runs
- **THEN** the key SHALL still be present afterwards

### Requirement: Fullscreen terminal rendering is the managed preference

The chezmoi-managed Claude Code user settings SHALL contain the top-level string setting `"tui": "fullscreen"`. A successful settings merge SHALL introduce this value when absent and enforce it over a different live value, under the existing `claude-settings-merge` contract.

On a supported interactive Claude Code session with these user settings loaded, no higher-precedence renderer override, and no upstream compatibility or startup-recovery fallback, the selected renderer SHALL be fullscreen.

#### Scenario: Fresh settings select fullscreen

- **WHEN** chezmoi creates Claude Code's user settings with the merge engine available
- **THEN** `~/.claude/settings.json` SHALL contain `"tui": "fullscreen"`

#### Scenario: An existing renderer preference converges

- **WHEN** the live user settings omit `tui` or set it to `"default"`
- **AND** chezmoi successfully merges the managed settings
- **THEN** the resulting top-level `tui` value SHALL be `"fullscreen"`

#### Scenario: Runtime opt-out is overwritten on apply

- **WHEN** Claude Code has saved `"tui": "default"` following a successful `/tui default` command
- **AND** chezmoi successfully applies the managed settings again
- **THEN** the saved preference SHALL return to `"fullscreen"`

#### Scenario: Unrelated runtime settings survive

- **WHEN** the live user settings contain an unmanaged preference such as `theme`
- **AND** chezmoi successfully applies the fullscreen preference
- **THEN** `tui` SHALL equal `"fullscreen"`
- **AND** the unmanaged preference SHALL retain its original value

#### Scenario: Repeated merge converges

- **WHEN** the successfully merged settings are processed again without changes
- **THEN** the second output SHALL be byte-identical to the first

#### Scenario: Supported interactive launch uses fullscreen

- **WHEN** a supported interactive Claude Code session starts with the applied user settings
- **AND** no higher-precedence renderer override or upstream fallback applies
- **THEN** `/tui` SHALL report the fullscreen renderer

### Requirement: Claude Code loads CLAUDE.md and AGENTS.md together

The managed key set SHALL include `pluginConfigs."cc-plugin-agents-md@builtin".options.instructionFiles` set to `"claude-md-and-agents-md"` in `dot_claude/modify_settings.json.tmpl`. Claude Code honours this key only in user settings, a `--settings` file or managed settings, so it MUST live in the user-scope source. The `cc-plugin-agents-md@builtin` ID is read only from Claude Code v2.1.285; earlier builds used `agents-md@builtin` and ignore an entry under the new ID.

#### Scenario: Fresh settings select both files

- **WHEN** `~/.claude/settings.json` lacks `pluginConfigs` and chezmoi applies the managed settings
- **THEN** it SHALL contain `"instructionFiles": "claude-md-and-agents-md"` under `pluginConfigs."cc-plugin-agents-md@builtin".options`

#### Scenario: The default mode is overwritten

- **WHEN** the live value is `"claude-md-or-agents-md"` and chezmoi applies the managed settings
- **THEN** it SHALL become `"claude-md-and-agents-md"`

### Requirement: The merge keeps the other plugin options

The settings merge SHALL descend through `pluginConfigs`, the plugin entry and `options`, so other plugin entries and other options survive.

#### Scenario: Unrelated plugin configuration survives

- **WHEN** the live file holds other `pluginConfigs` entries or other options under this plugin
- **THEN** they SHALL retain their values after the merge

#### Scenario: Repeated merge converges

- **WHEN** the merged output is processed again
- **THEN** the second output SHALL be byte-identical to the first

### Requirement: Code Mode is enabled on personal machines only

The managed `env` object in `dot_claude/modify_settings.json.tmpl` SHALL contain `"CLAUDE_CODE_EXPERIMENTAL_CODE_MODE": "1"` when chezmoi's `machineType` is `personal`, and SHALL NOT contain it for any other value, including an unset one. On those other machines the merge SHALL remove the key from the live file (see `claude-settings-merge`). The key SHALL live in user settings, because Claude Code ignores it in project settings.

#### Scenario: Personal machine gets Code Mode

- **WHEN** the template renders with `machineType = "personal"` and the merge runs on an empty live file
- **THEN** `env.CLAUDE_CODE_EXPERIMENTAL_CODE_MODE` is `"1"`
- **AND** `env.CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS` is still `"1"`

#### Scenario: Work machine renders no Code Mode key

- **WHEN** the template renders with `machineType = "work"` and the merge runs on an empty live file
- **THEN** `env` has no `CLAUDE_CODE_EXPERIMENTAL_CODE_MODE` key
- **AND** `env.CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS` is `"1"`

#### Scenario: Hand-added key on a work machine is removed

- **WHEN** the live file on a `work` machine holds `env.CLAUDE_CODE_EXPERIMENTAL_CODE_MODE`
- **AND** `chezmoi apply` runs
- **THEN** the key is absent from the result, and every other `env` key survives

#### Scenario: Other env keys survive on a personal machine

- **WHEN** the live file on a `personal` machine holds an unmanaged `env` key
- **AND** `chezmoi apply` runs
- **THEN** that key keeps its value next to the two managed keys

#### Scenario: Both renders are valid and stable

- **WHEN** the merge output for either machine type is fed back as the live file
- **THEN** the second merge produces the same bytes

### Requirement: IBKR order tools are denied

The managed `permissions.deny` array in `dot_claude/modify_settings.json.tmpl` SHALL include the exact rules `mcp__ibkr__submit_order`, `mcp__ibkr__modify_order` and `mcp__ibkr__cancel_order`, in that order. They are the IBKR tools that change an order the moment they run. They SHALL be present on every machine, with no chezmoi template conditional, alongside the rules required by "Deny rules block dangerous bash commands", which stay unchanged.

#### Scenario: Order submission is denied

- **WHEN** a Claude Code session attempts to call `mcp__ibkr__submit_order`
- **THEN** the deny rule SHALL match and the tool call SHALL be denied without prompting the user
- **AND** in auto mode the call SHALL NOT reach the safety classifier, because a matching deny rule resolves it first
- **AND** no order SHALL be placed in the IBKR account

#### Scenario: Order changes and cancellations are denied

- **WHEN** a Claude Code session attempts to call `mcp__ibkr__modify_order` or `mcp__ibkr__cancel_order`
- **THEN** the exact deny rule for that tool SHALL deny the call without prompting the user
- **AND** no order SHALL be changed or cancelled in the IBKR account

#### Scenario: Bash deny rules are preserved

- **WHEN** the managed `permissions.deny` array is inspected
- **THEN** it SHALL still contain every rule required by "Deny rules block dangerous bash commands"

#### Scenario: A hand-removed rule is restored on apply

- **WHEN** any of the three IBKR rules, such as `mcp__ibkr__submit_order`, is deleted by hand from `~/.claude/settings.json` and `chezmoi apply` runs
- **THEN** the managed `permissions.deny` array SHALL be written back with all three exact rules in it

### Requirement: No other IBKR permission rule is managed

The managed settings SHALL NOT deny any other `mcp__ibkr__` tool: tools that only read, draft an instruction the person approves in IBKR, or answer a question a denied tool raised, stay undenied. They SHALL NOT add an IBKR rule to `permissions.allow` or `permissions.ask`: read pre-approvals belong to the `stonks` plugin's own `allowed-tools`. No permission list SHALL contain an `mcp__ibkr__*` wildcard. In `deny` it would block the reads; in `allow` or `ask` it would also cover future tools.

#### Scenario: Position and order reads are not denied

- **WHEN** a Claude Code session calls `mcp__ibkr__get_account_positions`, `mcp__ibkr__get_account_orders`, `mcp__ibkr__get_order_instructions`, `mcp__ibkr__get_order_status`, `mcp__ibkr__get_order_rules`, `mcp__ibkr__get_flow_type` or `mcp__ibkr__preview_order`
- **THEN** no deny rule SHALL match the call

#### Scenario: Instruction drafting and question answers are not denied

- **WHEN** a Claude Code session calls `mcp__ibkr__create_order_instruction`, `mcp__ibkr__delete_order_instruction` or `mcp__ibkr__answer_order_question`
- **THEN** no deny rule SHALL match the call

#### Scenario: Saved-screener writes are not denied

- **WHEN** a Claude Code session calls `mcp__ibkr__create_saved_screener`, `mcp__ibkr__update_saved_screener` or `mcp__ibkr__delete_saved_screener`
- **THEN** no deny rule SHALL match the call

#### Scenario: The IBKR rules are exact

- **WHEN** the managed `permissions` object is inspected
- **THEN** its only `mcp__ibkr__` denies SHALL be the three rules of "IBKR order tools are denied", in that order
- **AND** no permission list SHALL contain an `mcp__ibkr__*` wildcard

#### Scenario: Obsolete IBKR denies are removed on apply

- **WHEN** `~/.claude/settings.json` denies `mcp__ibkr__create_order_instruction`, `mcp__ibkr__delete_order_instruction` or `mcp__ibkr__get_order_instructions` and `chezmoi apply` runs
- **THEN** the managed `permissions.deny` array SHALL hold the three exact IBKR order denies and none of the obsolete ones
- **AND** unrelated unmanaged settings SHALL be preserved
- **AND** a second apply SHALL leave the settings unchanged

### Requirement: Auto-compact window is pinned

The managed key set SHALL include a top-level `autoCompactWindow` in `dot_claude/modify_settings.json.tmpl` holding the JSON integer `500000` on every machine type. The value SHALL be a bare integer of at least 100000, never a string such as `"400k"` or `"auto"`, because Claude Code accepts only an integer for the top-level key.

#### Scenario: Fresh file gets the window

- **WHEN** the template renders for `machineType` `personal`, `work` or unset, and the merge runs on an empty live file
- **THEN** `autoCompactWindow` is the integer `500000`

#### Scenario: Divergent live value is replaced

- **WHEN** the live file holds `"autoCompactWindow": 1000000`
- **AND** `chezmoi apply` runs
- **THEN** `autoCompactWindow` is `500000`

#### Scenario: Re-apply is byte-identical

- **WHEN** the merge output is fed back as the live file
- **THEN** the second merge produces the same bytes

### Requirement: Per-model overrides survive apply

The merge SHALL NOT manage `modelSettings`. A per-model `autoCompactWindow` that `/autocompact` saved, and every other per-model key, SHALL keep its live value after `chezmoi apply`.

#### Scenario: A per-model window and effort level survive

- **WHEN** the live file holds `modelSettings.claude-opus-5-5` with `"autoCompactWindow": 1000000` and `"effortLevel": "xhigh"`
- **AND** `chezmoi apply` runs
- **THEN** both keys keep those values
- **AND** the top-level `autoCompactWindow` is `500000`
