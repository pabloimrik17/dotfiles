# Proposal

## Why

IBKR's MCP server dropped `create_order_instruction` and `delete_order_instruction` and added real order tools (github:pabloimrik17/dotfiles#228). The two managed `mcp__ibkr__` denies now match nothing. `submit_order`, `modify_order` and `cancel_order` sit behind the normal prompt, and in auto mode the safety classifier decides on them without asking.

This must land before pabloimrik17/daily-agentic-task-force#31 adds the order tools to the `stonks` known set. That would silence the plugin's only warning about them.

## What Changes

- Add three exact rules to the managed `permissions.deny`, in this order: `mcp__ibkr__submit_order`, `mcp__ibkr__modify_order`, `mcp__ibkr__cancel_order`.
- Remove the two obsolete instruction denies from the list. The tools are not gone: IBKR lists them under the `REVIEW_AND_APPROVE` flow type, and they stay undenied.
- Principle: deny any IBKR tool that changes an order the moment it runs. Tools that only read, or that draft an instruction the person still approves in IBKR's dashboard, stay undenied.
- Keep the exact-set rule: no other `mcp__ibkr__` tool is denied and no list holds a `mcp__ibkr__*` wildcard. Name the tools that stay undenied: `answer_order_question`, `create_order_instruction`, `delete_order_instruction`, `preview_order`, `get_order_status`, `get_order_rules`, `get_flow_type`, `get_order_instructions`, `get_account_positions`, `get_account_orders` and the three saved-screener writes.
- Restate the rationale. In the `AUTONOMOUS` flow type no IBKR approval stands between Claude and an order; these three tools place, change or cancel real orders.
- Update the guard's descriptions: installer post-install line, parity note, manual row, README MCP table cell.
- Move `tests/ibkr-mcp.test.ts` to the three-rule set.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `claude-user-preferences`: the order-instruction deny requirement is replaced by one that denies the three order-changing tools and one that keeps every other IBKR tool out of the managed permission lists.
- `mcp-global-config`: the `ibkr` name contract, rename, parity and manual-instruction scenarios list the three denied order tools instead of the two instruction tools.

## Impact

- `dot_claude/modify_settings.json.tmpl` (`permissions.deny`). `deny` is replaced as a whole leaf on merge, so existing machines need no migration.
- `tests/ibkr-mcp.test.ts`
- `run_onchange_install-packages.sh.tmpl` (IBKR line in "Manual Installation Required")
- `.agents/skills/sync-agent-config/parity.md` (IBKR MCP row)
- `docs/manual.html` (ibkr row), `README.md` (MCP table)
- Downstream: pabloimrik17/daily-agentic-task-force#31 rewrites the `stonks-sync` managed-settings scenario against this deny list.
