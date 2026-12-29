# Capability: ghostty-ux-enhancements

## Purpose

Configure Ghostty's user experience options — keybinds, cursor behavior, window state persistence, clipboard handling, update checking, secure input, directory inheritance, and close confirmation — to streamline daily terminal workflows on macOS.

## Requirements

### Requirement: Quick config reload keybind

The Ghostty config SHALL include `keybind = super+shift+comma=reload_config` to enable quickly reloading the configuration without restarting Ghostty.

#### Scenario: Reload config after editing

- **WHEN** the user presses Cmd+Shift+Comma after modifying the Ghostty config file
- **THEN** Ghostty reloads the configuration and applies changes immediately without restarting

### Requirement: Cursor can be moved by clicking at prompts

The Ghostty config SHALL include `cursor-click-to-move = true` to enable Option+click cursor positioning at shell prompts. This requires shell integration (configured with `shell-integration = detect`).

#### Scenario: Option+click moves cursor

- **WHEN** the user is at a shell prompt and Option+clicks at a different position in the prompt line
- **THEN** the cursor moves to the clicked position (via synthetic arrow key movements)

#### Scenario: Only works at prompts

- **WHEN** the user Option+clicks while an alternate screen application (e.g., vim) is running
- **THEN** the click-to-move behavior does NOT activate (alternate screen apps handle mouse input themselves)

### Requirement: Window state is always saved on exit

The Ghostty config SHALL include `window-save-state = always` to persist window positions, sizes, tabs, splits, and working directories whenever Ghostty exits.

#### Scenario: State restored after clean quit

- **WHEN** the user quits Ghostty with multiple tabs and splits open, then relaunches
- **THEN** all windows, tabs, splits, and their working directories are restored

#### Scenario: State restored after force quit

- **WHEN** Ghostty is force-quit or the system restarts
- **THEN** the last saved state is restored on next launch

### Requirement: Clipboard trims trailing spaces

The Ghostty config SHALL include `clipboard-trim-trailing-spaces = true` to strip trailing whitespace from text copied to the clipboard.

#### Scenario: Trailing whitespace stripped on copy

- **WHEN** the user selects and copies terminal text that has trailing spaces (common with fixed-width terminal output)
- **THEN** the clipboard content has trailing whitespace removed from each line

### Requirement: Auto-update notifications are enabled

The Ghostty config SHALL include `auto-update = check` to check for Ghostty updates and notify the user without automatically downloading or installing.

#### Scenario: Update notification

- **WHEN** a new Ghostty version is available
- **THEN** the user is notified but no automatic download or installation occurs

### Requirement: Secure keyboard input activates automatically

The Ghostty config SHALL include `macos-auto-secure-input = true` to automatically enable macOS Secure Input when a password prompt is detected.

#### Scenario: Password prompt activates secure input

- **WHEN** a password prompt is displayed in the terminal (detected by heuristics)
- **THEN** macOS Secure Input is automatically enabled, preventing other applications from reading keyboard events

#### Scenario: Secure input deactivates after password entry

- **WHEN** the password prompt is no longer displayed
- **THEN** Secure Input is automatically deactivated

### Requirement: Native scrollbar uses system default

The Ghostty config SHALL include `scrollbar = system` to use the native macOS overlay scrollbar that appears during scrolling and auto-hides.

#### Scenario: Scrollbar appears on scroll

- **WHEN** the user scrolls through terminal output
- **THEN** a native macOS overlay scrollbar appears and auto-hides after scrolling stops

#### Scenario: Scrollbar respects macOS system preferences

- **WHEN** the user has configured scrollbar behavior in macOS System Settings
- **THEN** Ghostty's scrollbar follows that system preference (always visible, when scrolling, etc.)

### Requirement: Explicit working directory defaults to home

The Ghostty config SHALL include `working-directory = home` to ensure that the default working directory is always `$HOME`, regardless of how Ghostty is launched (Dock, Spotlight, CLI, or launchd).

#### Scenario: Ghostty launched from Dock

- **WHEN** the user launches Ghostty from the macOS Dock
- **THEN** the initial terminal surface opens at `$HOME`

#### Scenario: Ghostty launched from CLI

- **WHEN** the user launches Ghostty from an existing terminal session in `/some/deep/path`
- **THEN** the initial terminal surface opens at `$HOME` (not `/some/deep/path`)

### Requirement: Tabs/windows use default directory; splits inherit working directory

The Ghostty config SHALL include differentiated working directory inheritance:

- `tab-inherit-working-directory = false` — new tabs start at the default working directory (`$HOME`)
- `split-inherit-working-directory = true` — new splits inherit the current surface's working directory
- `window-inherit-working-directory = false` — new windows start at the default working directory (`$HOME`)

This replaces the previous "all inherit = true" policy with a split-only inheritance model.

#### Scenario: New split inherits directory

- **WHEN** the user is in `~/projects/myapp` and creates a split
- **THEN** the new split starts in `~/projects/myapp`

### Requirement: Tabs and windows start at home

Tabs and windows SHALL default to `$HOME` for fresh context; splits inherit for contextual side-by-side work.

#### Scenario: New tab starts at home

- **WHEN** the user is in `~/projects/myapp` and opens a new tab with Cmd+T
- **THEN** the new tab starts at `$HOME`

#### Scenario: New window starts at home

- **WHEN** the user is in `~/projects/myapp` and opens a new window with Cmd+N
- **THEN** the new window starts at `$HOME`

#### Scenario: First window uses home

- **WHEN** Ghostty launches with no previous terminal surface
- **THEN** the working directory is `$HOME`

### Requirement: Close confirmation is explicitly enabled

The Ghostty config SHALL include `confirm-close-surface = true` to confirm before closing a terminal surface with a running process.

#### Scenario: Confirm before closing active process

- **WHEN** the user attempts to close a terminal surface that has a running process
- **THEN** a confirmation dialog appears

#### Scenario: No confirmation at idle prompt

- **WHEN** the user closes a terminal surface sitting at an idle shell prompt (with shell integration detecting no running process)
- **THEN** the surface closes without confirmation

### Requirement: Clipboard read requires user confirmation

The Ghostty config SHALL include `clipboard-read = ask` so that OSC 52 clipboard read requests trigger a confirmation dialog instead of being silently denied or allowed. This enables tools like tmux (clipboard sync), neovim over SSH, and shell scripts to read clipboard contents while preventing silent exfiltration by untrusted programs.

#### Scenario: User allows clipboard read

- **WHEN** tmux sends an OSC 52 clipboard read request for clipboard sync
- **AND** the user clicks "Allow" in the confirmation dialog
- **THEN** Ghostty returns the clipboard contents to tmux

#### Scenario: User denies clipboard read

- **WHEN** an unknown terminal program sends an OSC 52 clipboard read request
- **AND** the user clicks "Deny" in the confirmation dialog
- **THEN** Ghostty blocks the read and the program receives no clipboard data

#### Scenario: Setting is documented inline

- **WHEN** a user reads the Ghostty config file
- **THEN** a comment above `clipboard-read = ask` explains the security rationale (why `ask` over `allow`)
