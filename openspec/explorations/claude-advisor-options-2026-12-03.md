# Claude Code advisor options (2026-12-03)

Checked against Claude Code 2.1.335 and claude-swap 1.2.0. Tags: **[D]** official docs
(code.claude.com/docs/en/{advisor,settings-reference,env-vars,model-config}), **[C]** the
Claude Code CHANGELOG, **[B]** only in the 2.1.335 binary, **[L]** this Mac's state.

## Controls

| Control | Values | Notes |
| --- | --- | --- |
| `advisorModel` setting | `fable`, `opus`, `sonnet` (latest of each family) or a full ID such as `claude-opus-5-5`. Unset = advisor off | Any settings file [D]. A bad value is skipped silently, debug log only [B] |
| `--advisor <model>` | Same values. Hidden from `--help` | One session, beats the setting. Exits at launch on an unusable value [D] |
| `/advisor [model\|off]` | No argument opens a picker with "No advisor" | Saves to `~/.claude/settings.json` [D]; `off` deletes the key [B] |
| `CLAUDE_CODE_DISABLE_ADVISOR_TOOL=1` | — | Advisor off; `/advisor` gone, setting ignored [D] |
| `availableModels` | allowlist | A blocked advisor is dropped [D][C 2.1.172] |

Nothing else is configurable. The API tool (`advisor_20260301`, beta `advisor-tool-2026-03-01`)
has `max_uses`, `max_tokens` and `caching`, but Claude Code sends only `model` [B].
There is no environment variable for the advisor model [B].

These also turn the advisor off, because they stop the feature-flag fetch it needs on the
Anthropic API: `DISABLE_TELEMETRY`, `DO_NOT_TRACK`, `CLAUDE_CODE_DISABLE_FEATURE_FLAGS`,
`CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC` [D]. None is set in this repo [L].

## Limits

- Providers: Anthropic API, Claude Platform on AWS, Anthropic-managed Google Cloud (2.1.300+).
  Not Bedrock, Google Agent Platform or Foundry [D].
- The advisor must rank at or above the main model. An Opus 5.x main model accepts `opus` or
  `fable`; a Fable main model only `fable`. Haiku 4.5 can't advise [D].
- Advisor tokens bill at the advisor's rates or count toward subscription limits; shown in
  `/usage` [D].
- Subagents inherit the advisor and re-check the pairing [D]. Background requests (`/recap`,
  `/btw`) skip it [C 2.1.333].

## When a change takes effect

- Settings files are watched, but an interactive session fixes its advisor at launch. A rewrite
  of `advisorModel` reaches only sessions started afterwards. Only `-p`/Agent SDK sessions
  re-read it [B].
- `/advisor` changes the running session, but the current conversation keeps its old advisor
  until `/clear` or `/compact` [B].
- `--settings` outranks user settings; only managed settings beat it. If `--settings` is
  passed twice, the last one wins, unmerged [B].

## Fable as advisor

| Plan | Fable |
| --- | --- |
| Max, Ultra, Team premium seat, Enterprise premium seat | Included up to 50% of the weekly limit, then usage credits |
| Pro, Team standard seat | Usage credits from the start |

Source: support.claude.com/en/articles/15424964. The consent/credit check runs on every
request, and consent is stored per organization [B]. Without consent or credits the advisor is
dropped silently, with no fallback to another model [D][B].

This Mac [L]:
- `work` and `work2`: one Team org, premium seat tier. Fable consent given, but org-level extra
  usage disabled, so Fable past 50% drops the advisor rather than billing. A probe on `work`
  (`claude -p --advisor fable`) got a `claude-fable-5-2` advisor call, from the included allowance.
- `personal` and `personal2`: Pro, no Fable consent. A Fable advisor drops on them.

## claude-swap interaction

- No hook runs after a switch, in 1.2.0 or upstream 1.4.0. Open PR
  realiti4/claude-swap#577 adds `notify.command` for engine switches only.
- A switch rewrites the Keychain credential, `oauthAccount` in `~/.claude.json` and
  `~/.claude-swap-backup/sequence.json`; never `~/.claude/settings.json`.
- Autoswitch moves running sessions to another account within about 30 s. The rotation ignores
  model-specific windows such as Fable's.
- Cheapest read of the active account: `oauthAccount.organizationType` in `~/.claude.json`
  (`claude_team` = work accounts, `claude_pro` = personal accounts). cswap notes Claude Desktop
  can leave it stale.

## Version history

The changelog doesn't record when `advisorModel`, `--advisor` or `/advisor` first appeared;
its first mention (2.1.117) already refers to them. Later: `fable` alias 2.1.170;
`availableModels` applies 2.1.172; `/advisor` without a terminal 2.1.260; AWS/Google-managed
2.1.300; background requests skip it 2.1.333; Tab completion 2.1.335.
