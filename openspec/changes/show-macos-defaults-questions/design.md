# Design

## Context

See proposal.md - Why. `confirm()` in `run_onchange_install-packages.sh.tmpl` already prints with `printf` and strips escape sequences (agentic-task-5e2m). The script runs under `/bin/bash` 3.2 on macOS.

## Goals / Non-Goals

**Goals:**

- Make `confirm()` in the macOS script behave like the installer's default-yes path.

**Non-Goals:**

- Changing settings, groups or restart behaviour.
- Avoiding the rerun of every group when the script changes.

## Decisions

- **Copy the installer's code instead of sharing it.** A `.chezmoitemplates` partial would remove the duplicate, but each later edit to it would change the rendered content of this `run_once` script and ask every Mac the six questions again.
- **Copy only the default-yes path.** No group defaults to no, so the `[y/N]` branch would have no caller.
- **Keep the sed expression identical to the installer's.** It is already exercised there against OSC, DCS and CSI replies.
- **Test the whole rendered script.** Testing `confirm()` alone would not show that each of the six groups asks. The test replaces `/dev/tty` with a file, or with a missing path for the run without a terminal, as `tests/brew-sync-frozen.test.ts` does.

## Assumptions

- Duplicating the function is acceptable; the task asks for the same behaviour, not shared code.
- Leftover replies followed by plain Enter still mean yes, the group's default.
- Without a terminal the question is still printed before the warning, as in the installer.
- The manual and README need no change: neither describes these prompts.

## Risks / Trade-offs

- [A test that runs the script could change the developer's real settings] → Stub `defaults`, `killall` and `chflags` first on `PATH` and set a temporary `HOME`.
- [A file standing in for the terminal is reopened by every read, so all groups get its first line] → Use runs where all six answers are the same.
- [Bash prints a `read -p` prompt only when the input is a terminal, so the test's stand-in file cannot reproduce the hidden question itself] → The test still fails on the old script and proves `printf` prints the question; check it once on a real terminal.
- [Every Mac reruns all six groups once] → Accepted by the human; answering no to a group leaves it as it is.
