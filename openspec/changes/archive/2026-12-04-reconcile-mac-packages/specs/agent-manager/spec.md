# Spec Delta

## REMOVED Requirements

### Requirement: Conductor cask is installed only on Apple Silicon macOS

**Reason**: Conductor is installed on neither Mac, and on 2026-12-04 the user chose to stop
declaring it (agentic-task-3x6d.2). Its `arm64` guard was the only architecture key in the cask
list.

**Migration**: None. The `conductor` row leaves `ALL_CASKS`; a Mac that has Conductor keeps it,
unmanaged by the script.
