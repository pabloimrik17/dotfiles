# Tasks

## 1. Granola cask (work only)

- [x] 1.1 In `tests/install-script.test.ts`, extend the core-cask test (the `libreofficeRow` block) so
  a `work` render holds `granola|Granola|AI|AI meeting notes` and `personal` and unset renders do
  not; assert that no `BREW_VERSIONS` row names `granola`. Run it through the CPU queue and see it fail.
- [x] 1.2 Add the row inside the `machineType == "work"` block of `ALL_CASKS` in
  `run_onchange_install-packages.sh.tmpl`, after `libreoffice`. Verify that 1.1 passes and that the
  `bash -n` render test passes for both machine types.
- [x] 1.3 Document Granola as a work-only core app cask in the work-packages table of
  `docs/manual.html` and in the README's work list, using the `update-manual` and
  `update-readme` skills. Verify both name Granola as work only.

## 2. Granola MCP server (work only, Claude Code only)

- [ ] 2.1 Add tests that render the template for `personal`, `work` and unset, evaluate the rendered
  `MCP_STDIO_SERVERS` and `MCP_HTTP_SERVERS`, and expect 17 entries without `granola`, and 18 with
  `granola:https://mcp.granola.ai/mcp` only on `work`. Also assert that the raw array literals hold
  no template directive, and that `CODEX_HTTP_MCP_SERVERS`, `dot_config/opencode/opencode.jsonc` and
  the Junie merge template have no `granola` entry. Keep `tests/ibkr-mcp.test.ts`'s raw count of 17,
  and add a rendered work count of 18 next to it. See them fail.
- [ ] 2.2 After the `MCP_HTTP_SERVERS` literal, add one statement, guarded for `work`, that appends
  `granola` (design D1). Verify that 2.1 passes, and that a `work` render's pre-scan total counts 18.
- [ ] 2.3 Add the work-only Granola line to "Manual Installation Required" (design D3): `/mcp` to
  authenticate `granola`, training opt-out on, consent message on, calendar only. Add a test that it
  renders on `work` only.
- [ ] 2.4 Add a `Granola MCP` row to `.agents/skills/sync-agent-config/parity.md` with `none` for
  Codex, OpenCode and Junie. Verify the row exists.
- [x] 2.5 In `docs/manual.html`'s MCP servers table and in the README's MCP section, add `granola`
  (work only, OAuth through `/mcp`). Change "registers 17" to 17 on personal and 18 on work. Verify
  with `rg -n "17|granola" README.md docs/manual.html`.

## 3. Adoption choices in the docs

- [x] 3.1 Add a Granola entry to `docs/manual.html` covering work only, the Basic plan, macOS desktop
  only, personal features only (enhanced notes, transcription, templates, chat over meetings,
  recipes), calendar as the only integration, and the in-app steps (training opt-out, automatic
  consent message). It also states that audio and notes go to the US with no EU residency, so use on
  work meetings waits for company approval. Verify by reading the rendered section.

## 4. Integration checks

- [ ] 4.1 Run the whole test suite through the CPU queue (`bun test`) and `openspec validate
  add-granola-work-machines`. Both pass.
- [ ] 4.2 Render the script with `chezmoi execute-template` for `personal` and for `work`. Confirm
  with `rg granola` that the personal render contains no Granola row, MCP entry or manual line, and
  that the work render contains all three.

## Workflow follow-up

- Archive the change after the pull request merges.
