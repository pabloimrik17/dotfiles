# Proposal

## Why

The macOS defaults script hides its questions: `confirm()` passes them to `read -p` and sends stderr, where `read` writes its prompt, to `/dev/null`. On the first apply of a clean Mac the script looked hung and was cancelled twice.

## What Changes

- `confirm()` in `run_once_configure-macos-defaults.sh.tmpl` prints each question with `printf` before it reads the answer.
- It removes terminal escape sequences from the answer before matching it, as the installer's `confirm()` does.
- Tests cover the visible question, the run without a terminal and the leftover terminal replies.

No macOS setting or group changes. Because chezmoi keys `run_once` scripts by content, every Mac is asked the six questions once more.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `grouped-defaults-confirm`: adds requirements for the visible question, the answer without a terminal and leftover terminal replies.

## Impact

- `run_once_configure-macos-defaults.sh.tmpl` (`confirm()` only).
- A new test file under `tests/`.
- No new dependency.
