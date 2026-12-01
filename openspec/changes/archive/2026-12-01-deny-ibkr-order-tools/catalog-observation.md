# IBKR catalog observation

Observed 2026-11-29 in a Claude Code session with `ibkr` authenticated through OAuth. No order tool was called.

## Flow type decides the catalog

IBKR sets a flow type per OAuth session, `AUTONOMOUS` or `REVIEW_AND_APPROVE` (`get_flow_type`). The listed tools depend on it. `get_flow_type`'s description:

> REVIEW_AND_APPROVE: submit_order, preview_order, get_order_rules, get_order_status, answer_order_question, modify_order, and cancel_order are unavailable; use create_order_instruction, delete_order_instruction, and get_account_orders instead.

`create_order_instruction` and `delete_order_instruction` require `REVIEW_AND_APPROVE`; their descriptions point to `submit_order` and `cancel_order` for `AUTONOMOUS`.

The table below disagrees with the quote: `preview_order`, `get_order_rules` and `get_order_status` are listed in this `REVIEW_AND_APPROVE` session. None was called, so whether IBKR refuses them here is unknown. The observed listing is the record for this flow type; the `AUTONOMOUS` catalog rests on these descriptions alone.

## This session (`REVIEW_AND_APPROVE`, inferred from the catalog)

52 tools. Relevant entries:

| Tool | Listed | Notes |
| --- | --- | --- |
| `submit_order`, `modify_order`, `cancel_order`, `answer_order_question` | no | `AUTONOMOUS` only |
| `create_order_instruction`, `delete_order_instruction` | yes | Back in the catalog; `REVIEW_AND_APPROVE` only |
| `preview_order` | yes | "without submitting it… preview never places an order" |
| `get_order_rules`, `get_order_status`, `get_flow_type`, `get_order_instructions` | yes | Reads |
| `create_saved_screener`, `update_saved_screener`, `delete_saved_screener` | yes | Change saved screeners only |

## Order-changing tools

From the descriptions, the tools that change an order the moment they run are `submit_order`, `modify_order` and `cancel_order` (`AUTONOMOUS`). `answer_order_question` answers IBKR's confirmation questions on a submitted order. The instruction tools only draft instructions the person approves in IBKR's dashboard. `preview_order` never places an order.

## Read-only markers

Not visible: this Claude Code surface exposes each tool's description and input schema, not its MCP annotations. The read-only judgment above comes from the tool descriptions.

`mcp__ibkr__get_account_positions` ran with the managed denies applied.
