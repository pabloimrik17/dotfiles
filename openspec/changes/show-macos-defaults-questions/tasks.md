# Tasks

## 1. Show the questions and clean the answers

- [ ] 1.1 Add `tests/macos-defaults.test.ts`, which renders `run_once_configure-macos-defaults.sh.tmpl` for darwin and runs it with stubbed `defaults`, `killall` and `chflags`, a temporary `HOME` and a replaced `/dev/tty`. Cover: (a) all six questions appear with `[Y/n]`, each before its group's applied or skipping line; (b) with no terminal, six warnings, no `defaults write` and no restart; (c) terminal replies (OSC 11, cursor position) before `n` skip every group. Verify that (a) and (c) fail against the current script
- [ ] 1.2 Change `confirm()` in the script to print with `printf` and strip escape sequences, following the installer's default-yes path (use the `experiments:writing-comments` skill for its comment), and verify `bun test tests/macos-defaults.test.ts` passes
- [ ] 1.3 Check `docs/manual.html` for a description of these prompts, update it only if it is now wrong, and verify `bun test` and `bun run lint:oxfmt` pass
