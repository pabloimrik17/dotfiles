# Design

## Context

See proposal.md for motivation. State measured on 2026-12-05, nothing upgraded:

|                         | Intel personal Mac (reference host) | Work Mac          |
| ----------------------- | ----------------------------------- | ----------------- |
| linear                  | 2.6.0, pinned                       | 2.6.0, pinned     |
| Authenticated workspace | MonoLab (keyring)                   | MonoLab (keyring) |
| autonomous plugin       | 2.12.0                              | 2.8.0             |
| linear skill or plugin  | none                                | none              |
| Autonomous loop running | not checked                         | no                |

- `schpet/tap` shipped 3.0.0, 3.1.0 and 4.0.0 after 2.6.0; no prerelease reached the tap. The
  4.0.0 formula installs one prebuilt binary per architecture (22 MB on Intel, 155 MB before), with
  no dependencies, caveats or completions. The Intel tarball's sha256 matches the formula.
- No completions, `.linear.toml`, `.env` with `LINEAR_` keys or `LINEAR_*` variable exists on the
  Intel Mac. `~/.config/linear/credentials.toml` holds workspace metadata only.
- DATF calls linear in 13 ways (`plugins/autonomous/src/label-triage/trackers/linear.ts`,
  `select/readers/linear.ts`, `context/linear.ts`). It never deletes, never runs
  `linear --version`, and always passes the issue id.

## Goals / Non-Goals

**Goals:**

- Both hosts on linear 4.0.0 with an autonomous plugin that reads it.
- The loop never runs against a linear it cannot parse.
- dotfiles stops keeping a copy of DATF's command surface.

**Non-Goals:**

- Supporting 2.6.0 and 4.0.0 at once in DATF.
- `linear skill setup` (agentic-task-45wa), exit codes and batched `issue view` in DATF
  (agentic-task-ezz1), DATF declaring its own linear version (agentic-task-pqz8).
- Anything in the knowledge base.

## Decisions

Decided in the grill of agentic-task-3x6d.6 on 2026-12-05.

1. **Hard cut in DATF.** The plugin release that reads 4.0 output drops 2.6.0. No `--limit`
   spelling works on both (2.6.0 rejects `all`, 4.0.0 rejects `0`, both exit 2), and DATF has one
   user. This is an exception to rule R3.2.
    - Alternative: parsers that accept an array or `{nodes}`, plus a retry for `--limit`. Rejected:
      code to write, test and retire for a window of minutes.
    - Alternative: move the reads to `linear api`, whose output did not change. Rejected: own
      pagination and a new 30-second deadline, for no gain today.
2. **The DATF fix is its own Beads task** (agentic-task-u1j6), blocking the apply. It is another repo with its own
   OpenSpec change, PR and release-please release. Scope: arrays instead of `{nodes, pageInfo}` at
   the root and for nested lists, `--limit all`, no 250-children cap, no one-page guard on
   comments, fixtures from real 4.0.0 output, the texts that name 2.6.0.
3. **Apply order.** Loop stopped on both hosts → DATF release published → linear on the Intel Mac
   → linear on the work Mac → plugin updated on both → checks → loop restarted. The loop stops
   before the release exists because `/autonomous:loop --apply` looks for a new plugin version when
   it starts: a loop started after the release and before linear 4.0 could take a plugin that
   cannot read linear 2.6.0. agentic-task-u1j6 therefore ends with the fix merged and its
   release-please PR open; the apply merges that PR.
4. **A dry loop iteration replaces the checklist.** `/autonomous:loop` without `--apply` runs one
   full pass with DATF's real parsers and launches nothing. It covers the listing and the issue
   views. dotfiles records that instruction and no command list.
    - Alternative: rewrite the four checks for 4.0. Rejected: the list went stale once already.
    - Alternative: a new DATF command that also exercises writes. Rejected for now as more work.
    - Writes and comments are checked by hand once in this apply, with a disposable issue and label.
5. **The spec does not name the version.** `linear-cli-install` says the row holds the version
   verified on the reference host. A bump no longer needs a spec delta.
6. **Group 3 and later may pass group 2.** agentic-task-3x6d.9 no longer depends on
   agentic-task-3x6d.7. Rule R6 still holds: one apply at a time.
7. **`linear skill setup` is not adopted here.** It writes a skill stub and `SessionStart` hooks
   into `~/.claude/settings.json`, which chezmoi manages, and into Codex. agentic-task-45wa decides.
8. **Auth guidance keeps its content.** Only the mentions of 2.6.0 change. `linear auth status`
   still does not exist in 4.0.0.

## Changelog dossier

Sources: the GitHub releases of schpet/linear-cli v3.0.0-alpha.2 to v4.0.0, its `CHANGELOG.md`
(every entry in range is in the release notes), the source at tags v2.6.0 and v4.0.0, and
`Formula/linear.rb` in schpet/homebrew-tap. Classes: adopt, simplify, remove a workaround, breaking,
nothing to do.

Verified on 2026-12-05 against the MonoLab workspace with the release binary run from a scratch
directory, reads only: `issue query --all-teams --limit all --json` (array of 197, the count 2.6.0
returns with `--limit 0`), `--limit 0` (rejected), `label list --all --json` (array of 22),
`issue view <id> --no-comments --json` (object, arrays inside, `state` without `type`),
`issue comment list <id> --json` (array of 10), `api … --variable id=` (raw `{"data":…}`).

| Version | Finding                                                                                                                                                                                          | Class                                                                                                    | Lands              |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------- | ------------------ |
| 3.0.0   | Every `--json` list is an array, without `{nodes, pageInfo}`: `issue query`, `label list`, every `comment list`. Nested lists are arrays too: `labels`, `children`, `inverseRelations`.          | breaking                                                                                                 | DATF               |
| 3.0.0   | `--limit 0` is rejected; `--limit all` replaces it. `issue query` still defaults to 50, and with no `pageInfo` a cut list looks complete.                                                        | breaking                                                                                                 | DATF               |
| 3.0.0   | `comment list` fetches every page.                                                                                                                                                               | simplify: the one-page guard goes                                                                        | DATF               |
| 3.0.0   | `issue view` reads every child.                                                                                                                                                                  | simplify: the 250-children cap goes                                                                      | DATF               |
| 3.0.0   | Deletes and archives ask first; off a terminal they need `--yes` and exit 2 without it.                                                                                                          | breaking for the hand checks only: pass `--yes`                                                          | apply procedure    |
| 3.0.0   | Exit codes: 2 usage, 3 not found, 4 authentication, 5 unavailable (a write may have taken effect), 130 cancelled. 2.x exited 1 for all.                                                          | adopt, optional: DATF matches error text today, and the text still matches                               | DATF (task)        |
| 3.0.0   | Prompts need a terminal on stdin and stdout; a missing value exits 2 instead of waiting.                                                                                                         | nothing to do: DATF closes stdin and passes every value                                                  | —                  |
| 3.0.0   | An update with nothing to change exits 2; an empty `--description-file` counts as no flag.                                                                                                       | nothing to do: DATF compares before writing. Watch in the hand checks.                                   | apply verification |
| 3.0.0   | Progress and warnings go to stderr.                                                                                                                                                              | nothing to do: DATF parses stdout                                                                        | —                  |
| 3.0.0   | `linear api`: same arguments and raw output; 30-second deadline, 64 MiB cap.                                                                                                                     | nothing to do, watch: DATF allowed 120 s                                                                 | apply verification |
| 3.0.0   | `label list --all` is an alias of `--all-teams`.                                                                                                                                                 | nothing to do                                                                                            | —                  |
| 3.0.0   | `--add-label` appends, `--remove-label` removes, `--label` replaces; `label create -n -c` unchanged, color must be `#RRGGBB`.                                                                    | nothing to do                                                                                            | —                  |
| 3.0.0   | Keyring service and account names, `credentials.toml` and `LINEAR_API_KEY` precedence unchanged. The file is tightened to mode 0600; Keychain writes no longer show the key in the process list. | nothing to do                                                                                            | —                  |
| 3.0.0   | `--workspace` together with a `LINEAR_API_KEY` is an error; workspace selection no longer falls back to another key.                                                                             | nothing to do: neither is used                                                                           | —                  |
| 3.0.0   | Config is validated at startup; `.env` values are literal.                                                                                                                                       | nothing to do: no config file, no `.env`                                                                 | —                  |
| 3.0.0   | `linear --version` prints `linear <version>`.                                                                                                                                                    | nothing to do: 2.6.0 already did, nothing parses it                                                      | —                  |
| 3.0.0   | Saved 2.x completion scripts stop working.                                                                                                                                                       | nothing to do: none installed                                                                            | —                  |
| 3.0.0   | Single native binary; the JSR package is no longer published.                                                                                                                                    | nothing to do: brew tap                                                                                  | —                  |
| 3.0.0   | Proxies and the OS certificate store are honored; the image cache moves to `~/.cache/linear-cli`.                                                                                                | nothing to do                                                                                            | —                  |
| 3.1.0   | `issue update --delegate`, `comment resolve`; comment JSON gains `resolvedAt`, `resolvingCommentId`, `resolvingUser`.                                                                            | nothing to do: additive                                                                                  | —                  |
| 4.0.0   | Commands that defaulted to the current branch's issue need the issue argument.                                                                                                                   | nothing to do: DATF always passes it                                                                     | —                  |
| 4.0.0   | `issue list` is removed (`issue mine`, `issue query`). `issue start` no longer creates a branch; `issue pr` moves to `issue gh pr`; `vcs` and `pr_template` settings are ignored.                | nothing to do: unused                                                                                    | —                  |
| 4.0.0   | `issue view` takes several ids and then prints an array; its JSON gains `creator`, `createdAt`, `updatedAt`, `trashed`, `archivedAt`.                                                            | adopt, optional: one call for many issues                                                                | DATF (task)        |
| 4.0.0   | `issue complete` and `issue cancel`.                                                                                                                                                             | nothing to do: they refuse when a team has several such states; DATF's own query is better               | —                  |
| 4.0.0   | `linear skill show/setup/status/remove`; the Claude Code plugin is no longer published.                                                                                                          | adopt, undecided (decision 7)                                                                            | dotfiles (task)    |
| 4.0.0   | `linear config check` validates configuration offline.                                                                                                                                           | nothing to do: no config file                                                                            | —                  |
| 4.0.0   | Inline images in Ghostty and Rex, never inside tmux; OSC 8 links.                                                                                                                                | nothing to do                                                                                            | the tool           |
| 4.0.0   | `issue create` off a terminal without a team exits 2 instead of prompting.                                                                                                                       | nothing to do found: DATF's `labelling-new-tasks` skill names `issue create --label`, which still exists | DATF, watch        |

Not in 4.0.0 (unreleased on main): `issue view --json` gains `state.type`, `relations` and
`inverseRelations`. Until then DATF keeps its `linear api` query for the state type.

Looked for and not found: a change to the keyring entry, to `linear api` variable coercion, to
label resolution on `issue update`, or a formula dependency.

## Risks / Trade-offs

- [No brew rollback: brew installs only the current version] → The 2.6.0 release tarball stays
  downloadable; the binary can be put back by hand if both the plugin and linear must return.
- [From the DATF release until both linear and the plugin are updated, one of the two cannot read
  the other] → The loop is stopped on both hosts before the release is published and restarted
  last. Nobody starts `/autonomous:loop --apply` in that window.
- [The work Mac's plugin jumps from 2.8.0 to the fixed release] → Read the plugin's update holds
  before updating it there; the dry iteration is the check.
- [The dry iteration does not write or read comments] → One hand check of each in this apply.
- [The tap moves past 4.0.0 before the apply] → Rule R3.1: review the new releases, and the DATF fix
  is checked against the version brew installs.
- [The Intel Mac upgrades and the work Mac fails] → Rule R4: stop and ask; the loop stays stopped.

## Migration Plan

tasks.md is the plan.
