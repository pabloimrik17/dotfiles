# Spec Delta

## ADDED Requirements

### Requirement: OpenUsage comes from the core cask group

The `openusage` CLI that the autonomous plugin needs SHALL come from the OpenUsage app, which the
core cask group offers on every host (`gui-app-install`). The CLI ships inside the app, and the app
links it to `/usr/local/bin/openusage`. No shell file SHALL add an OpenUsage path. The manual SHALL
list `bun` and the `openusage` CLI as the plugin's runtime requirements and state that OpenUsage is
a core cask.

#### Scenario: Apply on a machine without OpenUsage

- **WHEN** chezmoi applies the dotfiles on a machine where OpenUsage is not installed
- **THEN** the core cask group offers the `openusage` cask, and no shell file adds an OpenUsage path
- **AND** `autonomous@daily-agentic-task-force` is still installed and enabled

#### Scenario: Manual is inspected

- **WHEN** the manual's Claude Code section is read
- **THEN** it lists `bun` and the `openusage` CLI as requirements of `/autonomous:run` and says
  OpenUsage is a core cask

## REMOVED Requirements

### Requirement: OpenUsage remains a manual prerequisite of the autonomous plugin

**Reason**: OpenUsage is now a core cask on every host (agentic-task-3x6d.2), so the dotfiles install
it. Replaced by "OpenUsage comes from the core cask group".

**Migration**: None. A Mac that already has OpenUsage keeps it; the cask pre-scan finds the app.
