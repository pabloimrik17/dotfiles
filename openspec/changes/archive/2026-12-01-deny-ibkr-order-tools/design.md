# Design

## Context

See proposal.md for the problem. The managed `permissions.deny` is a whole leaf in the settings merge: every apply writes the template's array over the live one. Adding rules to the template is enough to converge existing machines. The guard is described in five places besides the template: the two specs, the installer's post-install line, the parity note and the manual/README. `tests/ibkr-mcp.test.ts` pins the template, the installer line and the parity note.

## Goals / Non-Goals

**Goals:**

- No IBKR tool that changes an order the moment it runs is callable from Claude Code in any permission mode.
- The reads `stonks` needs stay unprompted by any deny.

**Non-Goals:**

- The `stonks` plugin's known-tool set, its warnings and its `stonks-sync` spec. Those move in pabloimrik17/daily-agentic-task-force#31, after this lands.
- Guarding non-order writes (alerts, watchlists, feedback, saved screeners).
- Detecting future IBKR catalog changes from dotfiles.

## Decisions

**Exact names, no wildcard.** A `mcp__ibkr__*` deny would block the reads; a pattern such as `mcp__ibkr__*_order` is not a supported rule form. Alternative rejected: an `ask` rule for the order tools. In auto mode, `ask` still reaches the user, but a mis-click places a real order. Deny is the only form with no approval path.

**Principle** (human decision, 2026-11-29). Deny any IBKR tool that changes an order the moment it runs. Tools that only read, or that draft an instruction the person still approves in IBKR's dashboard, stay undenied.

**Three rules, in this order** (human decision): `mcp__ibkr__submit_order`, `mcp__ibkr__modify_order`, `mcp__ibkr__cancel_order`. They replace the two instruction rules, which no longer fit the principle. Tests pin one fixed three-item sequence.

**Not denied** (human decision): `answer_order_question`, `create_order_instruction`, `delete_order_instruction`, `preview_order`, `get_order_status`, `get_order_rules`, `get_flow_type`, `get_order_instructions`, `get_account_positions`, `get_account_orders` and the three saved-screener writes.

**Remove the old requirement instead of modifying it.** Its scenarios are about the drafting and deletion tools. A REMOVED plus two ADDED requirements, one for the denies and one for what stays undenied, keeps each requirement to one behavior.

**Deviations from the approved proposal** (all the human's decision, 2026-11-29, after task 1.1 read the live catalog):

1. `answer_order_question` is no longer denied. The proposal denied it as the last step before execution and a backstop. It answers IBKR's confirmation question on an order that `submit_order` or `modify_order` sent, and a yes can send that order. Both are denied, so Claude Code cannot raise a question for it to answer. The human wants it available.
2. `create_order_instruction` and `delete_order_instruction` stay in the catalog and stay undenied. IBKR sets a flow type per OAuth session: `AUTONOMOUS` lists `submit_order`, `modify_order`, `cancel_order` and `answer_order_question`; `REVIEW_AND_APPROVE` lists the two instruction tools instead. `preview_order` was listed in the `REVIEW_AND_APPROVE` session, though `get_flow_type`'s description calls it unavailable there. The proposal assumed they were gone. They only draft instructions the person approves in IBKR's dashboard, so they fail the principle.
3. Task 1.1 could not see read-only markers or the `AUTONOMOUS`-only tools live. The session was `REVIEW_AND_APPROVE`, and Claude Code shows descriptions, not MCP annotations. Read-only status was judged from tool descriptions. The `AUTONOMOUS` tool names come from `get_flow_type`'s description. See `catalog-observation.md`.

**Leave `preview_order` undenied** (human decision). It returns what an order would do without placing it. A deny would break the rule that every IBKR deny covers a tool that changes the account. The spec names it as undenied, so a reversal is an explicit spec change.

**Saved-screener writes stay outside the guard** (human decision), like alerts and watchlists. They touch no position or order.

**Tests keep reading the server prefix from `MCP_HTTP_SERVERS`.** Extend the rule list and the not-denied list; add a merge case that hand-removes `submit_order` and one that starts from the old two-rule deny and ends with only the three order rules. The parity assertion moves from `order-drafting deny` to `order-placement deny`.

## Risks / Trade-offs

- [IBKR adds another submit-like tool under a new name] → It lands behind the normal prompt until someone adds a rule. The `stonks` unknown-tool warning, with the order-capable tier proposed in pabloimrik17/daily-agentic-task-force#31, is the signal. `answer_order_question` is no longer denied, so nothing backstops a missed tool.
- [A tool judged read-only or draft-only is not] → Read-only status came from tool descriptions, not MCP annotations, and the `AUTONOMOUS` tools were never listed live. If one of `preview_order`, `answer_order_question` or the instruction tools changes an order on its own, amend the spec to deny it.
- [A question raised outside this guard reaches `answer_order_question`] → A yes would send that order behind the normal prompt. The tool was never listed live, so whether IBKR scopes questions to the session that raised them is unverified.
- [Tool names change again] → The deny matches nothing, as now. Same mitigation as above.
- [The instruction tools run behind the normal prompt] → In `REVIEW_AND_APPROVE` they only draft instructions the person approves in IBKR's dashboard. The unknown-tool warning still covers any change to their set.

## Migration Plan

`chezmoi apply` rewrites `permissions.deny` on each machine. Rollback: revert the commit and apply again.
