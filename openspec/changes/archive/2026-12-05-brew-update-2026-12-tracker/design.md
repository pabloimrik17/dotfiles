# Design

## Context

See proposal.md for motivation. State measured on 2026-12-05, nothing upgraded:

|                             | Intel personal Mac (reference host)                    | Work Mac                                                      |
| --------------------------- | ------------------------------------------------------ | ------------------------------------------------------------- |
| beads                       | 1.3.0, source build, hold-pinned                       | 1.3.0, bottle, hold-pinned                                    |
| dolt                        | 2.3.5, source build, unpinned, installed as dependency | 2.3.4, bottle, unpinned                                       |
| icu4c                       | @78 78.3 only                                          | @78 78.3 and @79 79.1                                         |
| beads formula source        | homebrew/core                                          | homebrew/core (the trusted tap `gastownhall/beads` is unused) |
| beads Claude Code plugin    | 1.3.4                                                  | 1.3.4                                                         |
| Free disk                   | 10 GiB (floor is 13)                                   | 31 GiB at the snapshot                                        |
| `events` rows / first event | 6387 / 2026-09-04                                      | 11715 / 2026-09-14                                            |
| `is_blocked = 1` issues     | 319                                                    | 307                                                           |

- homebrew-core serves beads 1.3.4 and dolt 2.8.0. Both formulae depend on `icu4c@79`; beads
  depends on dolt. Neither has an Intel macOS bottle. dolt 2.8.0 needs Go 1.27.3 or later; the
  Intel Mac has go 1.27.4.
- Both hosts serve the tracker with `dolt sql-server --config .beads/dolt-server-config.yaml`
  (direct server mode, not proxied) and sync through `refs/dolt/data` on the agentic-task remote.
- The store is at schema v66 on both hosts. beads 1.3.1–1.3.4 add no migration and keep the embedded
  Dolt engine.
- No `.beads/.env` exists. Neither agentic-task nor DATF uses `BEADS_DIR`, `bd sql`, `bd query`,
  `bd delete` by abbreviation, `bd purge`, `bd prune`, `bd compact`, `bd flatten`,
  `bd rules compact`, `bd backup` in scripts, or `bd dolt status --json`.
- All text columns of the store use `utf8mb4_0900_bin`.

## Goals / Non-Goals

**Goals:**

- Both hosts on beads 1.3.4 and dolt 2.8.0, with the store repaired by `bd recompute-blocked`.
- The remote never holds data written by dolt 2.8.0 while a host still runs 2.3.x.
- A failed Intel build leaves the work Mac and the remote as they were.

**Non-Goals:**

- beads 1.4.0 (release candidates only; migrations 67–74).
- Backfilling the work Mac's missing `events` rows (gastownhall/beads#7039).
- `bd doctor` cleanup: outdated git hooks, orphan event rows, duplicates, stale molecules.
- Adopting proxied-server mode, auto-backup or the new git-remote cache settings.

## Decisions

Decided in the grill of agentic-task-3x6d.4 on 2026-12-05.

1. **Review range ends at dolt 2.8.0.** Brew installs only the current version. If either formula
   moves again before the apply, rule R3.1 of the epic repeats the review for the new versions only.
2. **Two stacked PRs with `gh stack`.** PR 1 removes the hold entry and carries this change's
   artifacts; it merges before any upgrade because `brew-upgrade-pinned` refuses a recorded hold.
   PR 2 declares dolt, sets both rows to the versions installed on the Intel Mac and exports the
   variable; it merges after both hosts are upgraded.
    - Alternative: declare dolt in PR 1 with row `2.3.5`. Rejected: the work Mac (2.3.4) would be
      behind and be offered a sync outside this procedure.
    - Until PR 2 merges dolt is undeclared and unpinned, so it is upgraded with `brew upgrade dolt`,
      one package, not with `brew-upgrade-pinned`.
3. **Per host: dolt, then beads, then `bd recompute-blocked`.** The recompute is only correct on a
   Dolt server at 2.4.0 or later (dolthub/dolt#11886). Upgrading dolt on its own makes the server
   stop and start an explicit step instead of a side effect of the beads upgrade.
4. **Mixed-version rule.** Push from both hosts on the old versions, stop both servers, upgrade the
   Intel Mac completely, then the work Mac. No `bd dolt push` from an upgraded host until both are
   upgraded.
5. **Safety net is a native backup.** `bd backup init <dir>` and `bd backup sync` on each host, to a
   directory outside the repo, before stopping the server. Old kegs are not kept: the Intel Mac has
   no disk for them, and a store written by 2.8.0 may not open with 2.3.5.
6. **After the lift beads is an ordinary frozen package.** No new guard against 1.4.0. The freeze
   stops both hosts from advancing on their own; the review of the cycle that adopts 1.4.0 decides
   whether a hold is needed again.
7. **Missing events are not backfilled.** The work Mac lacks about 2400 audit events from
   2026-09-04 to 2026-09-14; the Intel Mac has them. The upstream fix (gastownhall/beads#8047, not in
   1.3.4) restores them from the clone's Dolt history. `bd compact` and `bd flatten` rewrite that
   history, so neither runs on any host until a release includes #8047. A Beads task records the
   rule in `agentic-task/AGENTS.md`.
8. **`bd doctor` cleanup is a separate Beads task** in agentic-task. `bd doctor --fix` never runs
   under bd 1.3.0 (see the dossier, #7899).
9. **`DOLT_DISABLE_VERSION_CHECKS=true` in `dot_zshrc.tmpl`.** It covers interactive shells only,
   until agentic-task-zsdv gives non-interactive shells the same environment.
10. **Rehearsal on a copy before brew changes anything** (added 2026-12-05, after the grill).
    Upstream's prebuilt bd 1.3.4 and dolt 2.8.0 for Intel macOS run against a scratch workspace
    restored from the backup. A failure there costs nothing: brew and the real store are untouched.
    It does not cover pull and push, because a copy must not sync; the 2.6.0 merge change is first
    exercised in the real apply.

## Changelog dossier

Sources: the GitHub releases of gastownhall/beads v1.3.1-rc.1 to v1.3.4 and its `CHANGELOG.md` at
v1.3.4; the GitHub releases of dolthub/dolt v2.3.5 to v2.8.0; the homebrew-core formulae and their
history. Classes: adopt, simplify, remove a workaround, breaking, nothing to do.

### beads 1.3.0 → 1.3.4

| Version | Finding                                                                                                                                                      | Class                                                                                 | Lands                         |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------- | ----------------------------- |
| 1.3.2   | Migration 0059 marked unrelated beads as blocked on Dolt servers before 2.4.0; nothing repairs it automatically (#7037). Our store crossed 0059 under 1.3.0. | adopt: run `bd recompute-blocked` once, after dolt 2.8.0                              | the tool, both hosts          |
| 1.3.3   | A clone that adopted migration 0062 by pull has an empty `events` table; not fixed in 1.3.4 (#7039, fix #8047 on main). The work Mac is the affected clone.  | adopt: rule against `bd compact` and `bd flatten`                                     | agentic-task (follow-up task) |
| 1.3.3   | `bd doctor --fix` imported the tracked `issues.jsonl` over a server database (#7899). Ours is server mode with an `issues.jsonl` from 2026-10-14.            | remove a workaround: the hazard ends with the upgrade                                 | the tool                      |
| 1.3.3   | A committed `.beads/.env` could make bd run a command (#7879); option-shaped remote URLs reached git and ssh as options (#7881).                             | nothing to do: no `.env`; our `sync.remote` is a plain `git+https` URL                | —                             |
| 1.3.3   | bd sends credentials to endpoints named in shared config (#7886, known issue).                                                                               | nothing to do: single-owner repo, no tracker tokens set                               | —                             |
| 1.3.3   | `bd dolt remote reset-data` through a running server can empty the remote (known issue).                                                                     | nothing to do: never run it; restart the server first if it is ever needed            | —                             |
| 1.3.3   | `bd delete` needs the full id (#7375).                                                                                                                       | nothing to do: no script deletes                                                      | —                             |
| 1.3.3   | `bd compact` fixes for out-of-order commit dates and writes during a run (#8046, #8050).                                                                     | nothing to do: compact is ruled out (decision 7)                                      | —                             |
| 1.3.2   | The post-commit blocked recheck could revert concurrent writes on the server backend (#7146).                                                                | nothing to do: fixed by the upgrade                                                   | —                             |
| 1.3.2   | Go 1.26.10 and dependency floors; govulncheck clean in 1.3.3.                                                                                                | nothing to do                                                                         | —                             |
| 1.3.1   | `bd close` with several ids exits non-zero when one fails (#6740).                                                                                           | nothing to do: DATF closes one id per call; a failure there should be an error        | —                             |
| 1.3.1   | `BEADS_DIR` must name the `.beads` directory (#6938).                                                                                                        | nothing to do: unused                                                                 | —                             |
| 1.3.1   | `bd sql` output and `--readonly` parsing (#6932); piped `bd query` is unlimited (#6744).                                                                     | nothing to do: no script uses them                                                    | —                             |
| 1.3.1   | `bd config set <dotted.key>` rewrites a flat key as a nested mapping (#6578). Our `config.yaml` has a flat `sync.remote`.                                    | nothing to do: only matters if `bd config set` is run; check for a duplicate key then | agentic-task                  |
| 1.3.1   | `bd doctor` warns about a missing `.beads/dolt-server-config.yaml` gitignore pattern (#5978).                                                                | adopt, optional                                                                       | agentic-task (follow-up task) |
| 1.3.1   | Proxied-server backup, auto-backup, `bd show --watch`, `bd dolt status --json` shape.                                                                        | nothing to do: direct server mode                                                     | —                             |
| 1.3.1   | `bd purge --wisps-plane`, `--limit`, hour-precision `--older-than`.                                                                                          | nothing to do: no retention sweep                                                     | —                             |
| 1.3.4   | `GT_ROOT` is read from `.beads/.env` again (#8118).                                                                                                          | nothing to do: no Gas City                                                            | —                             |

The plugin has been at 1.3.4 since 2026-11-04 on both hosts while bd stayed at 1.3.0; the upgrade
ends that skew.

### dolt 2.3.4 → 2.8.0

Minor bumps and their stated reason:

- 2.4.0: `INSERT … ON DUPLICATE KEY UPDATE` now needs the UPDATE privilege; some error codes match
  MySQL.
- 2.5.0: one SQL transaction can commit on more than one branch.
- 2.6.0: `dolt_merge()` uses a virtual merge base across several merge bases and can raise
  conflicts it used to resolve to the newest change.
- 2.7.0: merge-conflict artifacts for schema merges are unreadable by older versions.
- 2.8.0: `dolt_merge('--squash')` and `dolt_pull('--squash')` no longer commit.

| Version      | Finding                                                                                                                                   | Class                                                                                                           | Lands                     |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- | ------------------------- |
| 2.4.0        | Planner fix behind gastownhall/beads#7037 (dolthub/dolt#11886).                                                                           | adopt: enables the recompute                                                                                    | the tool                  |
| 2.6.0        | New merge algorithm (#12125, #12086); regressions fixed in 2.7.2 and 2.7.3. Two hosts that pull from each other have several merge bases. | breaking, behaviour: a `bd dolt pull` may now report a conflict. `bd conflicts list` is already a session step. | agentic-task, no edit     |
| 2.7.0        | Schema-merge conflict artifacts cannot be read by older versions (#12334).                                                                | breaking, conditional: covered by decision 4                                                                    | apply procedure           |
| 2.7.8        | Git remotes write new table files as archives (#12573). Whether 2.3.x reads them was not tested.                                          | breaking, wire: covered by decision 4                                                                           | apply procedure           |
| 2.7.8        | UCA collation indexes need a rebuild (#12540).                                                                                            | nothing to do: every column is `utf8mb4_0900_bin`                                                               | —                         |
| 2.8.0        | `--squash` no longer commits (#12782 release notes).                                                                                      | nothing to do: bd's compact uses reset and cherry-pick, and compact is ruled out                                | —                         |
| 2.4.0–2.8.0  | Error codes moved from 1105 to MySQL codes.                                                                                               | nothing to do found: bd 1.3.4 mentions 1105 only in a comment in the files checked. Not exhaustive.             | apply verification        |
| 2.7.9        | `dolt_transactions_disabled` removed (#11936).                                                                                            | nothing to do: bd does not reference it                                                                         | —                         |
| 2.4.1        | Persistent git fetch anchor (#11991) and no re-inflation on ranged reads (#11989).                                                        | remove a workaround: faster pull and push; may end the pre-push fsck timeouts we recorded                       | the tool                  |
| 2.6.2, 2.7.7 | A cancelled push no longer wedges the server (#11741); long-lived servers no longer fail a push with "Blob not found" (#11323).           | nothing to do: fixed by the upgrade                                                                             | —                         |
| 2.7.3, 2.7.6 | Git-remote spool files move to `.dolt/git-remote-cache/spools`.                                                                           | nothing to do: `.beads/dolt/` is gitignored                                                                     | —                         |
| 2.6.2        | fsck also validates working sets and in-progress merges (#12277).                                                                         | nothing to do, watch: the pre-push check does more work                                                         | —                         |
| 2.4.0–2.8.0  | GC races, fsync before rename, GC no longer stalls queries.                                                                               | nothing to do                                                                                                   | —                         |
| 2.7.3        | The table writer defers edits (#12414); follow-up fixes in 2.7.6.                                                                         | nothing to do, watch                                                                                            | apply verification        |
| 2.7.4        | `DOLT_DISABLE_VERSION_CHECKS` (#12489); read with `strconv.ParseBool`.                                                                    | adopt (decision 9)                                                                                              | dotfiles `dot_zshrc.tmpl` |
| 2.4.1        | `git-remote.max-history-commits`, `git-remote.reset-history-on-prune` (#11993).                                                           | nothing to do: defaults unchanged                                                                               | —                         |
| 2.6.0        | Go 1.27.3 (#12154).                                                                                                                       | nothing to do: go 1.27.4 is installed                                                                           | Intel Mac                 |
| 2.5.0–2.7.9  | Security fixes in remotesrv, cluster headers, `SET GLOBAL`, event DEFINER, FILE privilege.                                                | nothing to do: none of those surfaces is exposed                                                                | —                         |

Looked for and not found: a change to the chunk, table-file, journal or manifest format; a
migration step; a change to auto-GC defaults; a removed or renamed `sql-server` yaml key; a change
to the `refs/dolt/data` ref; a telemetry default change.

### icu4c@79

New transitive formula, 79.1. It is keg-only and sits beside `icu4c@78`, which chafa, harfbuzz,
librsvg and mdfried still use (group 12). It is not frozen: the freeze does not cover transitive
formulae.

## Risks / Trade-offs

- [bd 1.3.4 was released when dolt 2.7.0 was current; upstream did not test it against a 2.8.0
  server] → Decision 10 rehearses the pair on a copy before brew changes anything. The rehearsal
  cannot pull or push, so the Intel Mac is still verified (read, `bd doctor`, `bd dolt pull`,
  `bd recompute-blocked`) before the work Mac is touched.
- [A bd command from any agent session can start the old server during the upgrade] → Run the apply
  with no other agent sessions on the host, and check for a `dolt sql-server` process right before
  each `brew upgrade`.
- [The Intel Mac has 10 GiB free and needs three source builds] → Free space to 13 GiB before each
  build, one build at a time.
- [The Intel Mac upgrades and the work Mac fails] → Rule R4: stop, ask in the inbox thread, and do
  not push from the Intel Mac.
- [dolt upgrades on the Intel Mac and beads fails to build] → bd 1.3.0 stays against a 2.8.0 server.
  Stop and ask; the remote is untouched.
- [No rollback of binaries] → The backup restores the store under the new binaries; the remote keeps
  the pre-upgrade data until the first push.
- [The 2.6.0 merge change surfaces a conflict on the first pull] → Resolve it with
  `bd conflicts list` as the session steps already require; never pick a side blindly.

## Migration Plan

tasks.md is the plan. Order: refresh brew data, PR 1, `chezmoi update`, push and backup, stop
servers, rehearsal on a copy, Intel Mac, work Mac, recompute and sync, PR 2, `chezmoi update`.
