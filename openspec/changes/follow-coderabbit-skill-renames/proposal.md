# Proposal

## Why

CodeRabbit renamed its skills. The install script still asks `coderabbitai/skills` for `autofix`, which no longer exists, so skills.sh fails with `SKILLS_NO_MATCHING_SKILLS`, the script exits 1 and chezmoi never runs the later scripts: one skill dropped by a third party blocks the rest of an apply. The renamed install of `code-review` still succeeds, but now fetches the skill packaged for CodeRabbit's MCP plugin instead of the standalone `coderabbit-review`.

## What Changes

- The installer and the non-macOS instructions ask for `coderabbit-review` and `coderabbit-autofix` by their upstream names, without `--rename`.
- Macs with an older install are moved over by the same run: install the new skill, verify it, remove the old one.
    - `autofix` from `coderabbitai/skills` is removed once `coderabbit-autofix` is in.
    - `coderabbit-review` is reinstalled when the skills.sh lock says it came from another path of `coderabbitai/skills`.
    - The cleanup of the old `code-review` stays, but no longer requires the replacement to be a renamed one.
- A skill that its source no longer has becomes a warning, repeated in the script's final summary. It is not a counted error, so it does not make the script exit 1. This covers every skills.sh skill in the group. Every other failure still counts.
- `docs/manual.html` and the tests follow. The test of a failed re-read of the skills list checks a skill that it can actually catch.

Not changed: how other counted errors stop the later scripts, the two `gh skill` installs, CodeRabbit's other skills, and any detection of upstream renames before an apply.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `coderabbit-skills`: both skills are installed by their upstream names, and the installer replaces the older installs.
- `skills-global-install`: a skill missing upstream is a warning named in the final summary, and a listed skill can be reinstalled when it came from the wrong upstream path.
- `greptile-skills-install`, `slidev-skill-install`, `gluestack-ui-v5-skill-install`, `tuicr-skill-install`: their "failures do not abort" requirements say that every failure is counted, so they gain the same exception.

## Impact

- **Files**: `run_onchange_install-packages.sh.tmpl`, `tests/install-script.test.ts`, `tests/fixtures/skills-npx-stub.sh`, `docs/manual.html`, and the Purpose of `openspec/specs/coderabbit-skills/spec.md`.
- **Machines**: the script's content changes, so the next `chezmoi apply` runs it on every Mac. `/autofix` becomes `/coderabbit-autofix`; `/coderabbit-review` keeps its name.
- **Other tasks**: this absorbs agentic-task-v9ls and agentic-task-8817.
