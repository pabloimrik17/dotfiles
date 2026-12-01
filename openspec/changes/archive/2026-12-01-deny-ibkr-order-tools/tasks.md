# Tasks

## 1. Confirm the catalog

- [x] 1.1 In a Claude Code session with `ibkr` authenticated, record the catalog per flow type (`get_flow_type`: `AUTONOMOUS` and `REVIEW_AND_APPROVE`) and each order and saved-screener tool's read-only judgment, taken from its description since MCP annotations are not visible, in `openspec/changes/deny-ibkr-order-tools/catalog-observation.md`; verify it names `submit_order`, `modify_order` and `cancel_order` as the order-changing tools

## 2. Deny rules

- [x] 2.1 In `permissions.deny` of `dot_claude/modify_settings.json.tmpl`, replace `mcp__ibkr__create_order_instruction` and `mcp__ibkr__delete_order_instruction` with `mcp__ibkr__submit_order`, `mcp__ibkr__modify_order` and `mcp__ibkr__cancel_order`, in that order
- [x] 2.2 In `tests/ibkr-mcp.test.ts`, rename the "IBKR order instruction denies" suite to cover order tools: the three-rule exact list, the not-denied tools (`answer_order_question`, `create_order_instruction`, `delete_order_instruction`, `preview_order`, `get_order_status`, `get_order_rules`, `get_flow_type`, `get_order_instructions`, `get_account_positions`, `get_account_orders`) and saved-screener writes, and merge cases starting from a hand-removed `submit_order` and from the old two-rule deny (ending with only the three rules); verify `bun test tests/ibkr-mcp.test.ts` passes
- [x] 2.3 Run `chezmoi diff ~/.claude/settings.json` and verify the only change is the two instruction denies replaced by the three order denies

## 3. Descriptions of the guard

- [x] 3.1 Rewrite the IBKR line in "Manual Installation Required" of `run_onchange_install-packages.sh.tmpl` to name the three denied order tools; update the installer-line assertions in `tests/ibkr-mcp.test.ts` to the new names and verify they pass
- [x] 3.2 Reword the IBKR MCP note in `.agents/skills/sync-agent-config/parity.md` around the order-placement deny, keeping `only consumer` and `` `stonks` ``; update the parity assertion to `order-placement deny` and verify it passes
- [x] 3.3 Update the ibkr row in `docs/manual.html` to list the three denied order tools, and the README MCP table cell to "order placement denied"; verify with `grep -n "submit_order" docs/manual.html` and by reading the README row

## 4. Integration

- [x] 4.1 Run `openspec validate deny-ibkr-order-tools --strict` and the full `bun test`; verify both pass
- [x] 4.2 After `chezmoi apply`, verify `/permissions` in a live session lists the three IBKR denies and that `mcp__ibkr__get_account_positions` still runs; never call an order tool to test the deny, since a miss would place a real order

## Workflow follow-up

- Tell pabloimrik17/daily-agentic-task-force#31 the deny list landed, so the plugin can add the order tools to its known set.
- Archive the change after review.
