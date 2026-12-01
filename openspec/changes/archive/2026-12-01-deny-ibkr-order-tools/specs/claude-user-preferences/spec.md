## REMOVED Requirements

### Requirement: IBKR order instruction creation and deletion are denied

**Reason**: IBKR's `AUTONOMOUS` flow type lists order tools that place, change or cancel real orders with no approval in IBKR's app (github:pabloimrik17/dotfiles#228). The two instruction tools are listed only under `REVIEW_AND_APPROVE`, and they only draft instructions the person approves, so they no longer belong in the deny list.

**Migration**: Drop both rules from the managed `permissions.deny`. "IBKR order tools are denied" and "No other IBKR permission rule is managed" replace this requirement. `deny` is a whole leaf, so `chezmoi apply` removes the old rules on every machine.

## ADDED Requirements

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
