# Proposal

## Why

Claude Code 2.1.334 started serving an "auto" auto-compact window of 400K tokens for every current 1M model, rolled out from the server. Nobody here chose 400K, and nothing in the repo records it. The value can change without a client update. The one-time offer answers ("keep 1M") are stored per account in `~/.claude.json`, so they do not follow claude-swap account switches. The user wants one definitive window that chezmoi owns.

## What Changes

- `dot_claude/modify_settings.json.tmpl` adds a top-level `autoCompactWindow` to MANAGED as a bare integer. The value is `500000`, chosen in the grill.
- With a numeric user-settings window, Claude Code no longer applies the served "auto" map and no longer shows the "Autocompact now defaults to…" offer.
- `modelSettings` stays unmanaged. `/autocompact` still saves per-model overrides, and those survive `chezmoi apply`.
- A new test renders the template and checks the merge.
- The manual gets an "Auto-compact window" entry next to Code Mode.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `claude-user-preferences`: adds the managed auto-compact window and the rule that per-model overrides survive apply.

## Impact

- **Files**: `dot_claude/modify_settings.json.tmpl`, new `tests/claude-auto-compact.test.ts`, `docs/manual.html`. `GLOSSARY.md` gained **Auto-compact window** during the grill.
- **Behaviour**: main sessions on 1M-context models compact near the pinned window; a model with a smaller context compacts at its own limit. Subagents inherit it; frontmatter can only lower it.
- **Usage data** (transcripts, last 30 days, main sessions; replayed per window):
    - Personal Mac: peak 539K, so 600K and 1M behave the same. 400K saves about 2% of context tokens at about 2 compactions per week; 300K saves about 14% at about 11.
    - Work Mac: peak 689K. 400K saves about 12% at about 6 compactions per week; 300K saves about 23% at about 13. Subagents there reach 796K.
- **At 500K** (replayed, last 30 days): the personal Mac never compacts by size (one session in 90 days crossed 500K), so the pin raises it from today's served 400K. The work Mac compacts about 2 times a week in main sessions and 2 in subagents, saving about 3% and 5% of context tokens.
- **Work Mac today**: no "auto" window was served there through 2.1.333, the newest version in its transcripts, so it ran at 1M.
- **Both machine types**: the same value on both (design D3).
