# gui-app-install Specification

## Purpose

Installs the GUI apps with Homebrew casks: the core set for each machine type, the optional apps the user confirms one by one, and the check for apps that are already installed.

## Requirements

### Requirement: Optional cask apps are installed with individual confirmation

Rows in `ALL_CASKS` whose `Category` is `Optional` SHALL be prompted individually. They SHALL comprise the following 9 rows:

- Communication: `telegram`, `whatsapp`, `microsoft-teams`
- Media: `stremio`
- Utilities: `appcleaner`
- Other: `vnc-viewer`, `raspberry-pi-imager`, `folx`, `philips-hue-sync`

Each optional cask SHALL have its own individual `confirm()` prompt.

#### Scenario: User selects specific optional casks

- **WHEN** the optional cask prompts are presented
- **THEN** each `Optional` row is asked individually and only confirmed casks are installed

#### Scenario: User declines all optional casks

- **WHEN** the user declines every optional cask prompt
- **THEN** no optional casks are installed

### Requirement: Removed and disabled casks are not offered

`ALL_CASKS` SHALL hold no row for `transmission-remote-gui` or `spark`. Two rows are removed. `transmission-remote-gui` was disabled upstream on 2026-09-01 for failing Gatekeeper, so a fresh `brew install --cask` fails outright. `spark` resolves to `spark-app`, a keyboard-shortcut manager, not the mail client of that name — the intended application is not available as a cask.

#### Scenario: Removed rows are absent

- **WHEN** the install script is loaded
- **THEN** `ALL_CASKS` contains no row for `transmission-remote-gui` and none for `spark`

#### Scenario: A disabled cask is not offered

- **WHEN** the optional cask prompts are presented
- **THEN** no prompt offers a cask that upstream has disabled, so accepting a prompt cannot fail
  immediately

### Requirement: Cask installation checks for existing app before installing

Before each `brew install --cask`, the script SHALL check if the corresponding `.app` already exists in `/Applications/`. If the app exists, the cask SHALL be skipped with an informational message.

#### Scenario: App already installed manually

- **WHEN** `/Applications/Visual Studio Code.app` already exists
- **THEN** the `visual-studio-code` cask is skipped with message `visual-studio-code — already installed, skipping`

#### Scenario: App not present

- **WHEN** `/Applications/Visual Studio Code.app` does not exist
- **THEN** `brew install --cask visual-studio-code` is executed

### Requirement: Cask-to-app-name mapping handles non-trivial names

The script SHALL provide a `cask_to_app()` function that maps cask tokens to the path of their installed application relative to `/Applications`, so the existing-app check resolves. All casks in `ALL_CASKS` with non-trivial branding, casing, or directory nesting SHALL be explicitly mapped. The mappings of the scenario "The hardcoded mappings" SHALL be hardcoded in the `ALL_CASKS` rows. The `transmission-remote-gui` row is removed along with its cask.

#### Scenario: Known mapping resolves correctly

- **WHEN** `cask_to_app "visual-studio-code"` is called
- **THEN** the function returns `Visual Studio Code`

#### Scenario: The hardcoded mappings

- **WHEN** `cask_to_app` is called with a cask of this table
- **THEN** the function returns the path beside it

| Cask                   | App path (relative to `/Applications`) |
| ---------------------- | -------------------------------------- |
| `visual-studio-code`   | `Visual Studio Code`                   |
| `dbeaver-community`    | `DBeaver`                              |
| `jetbrains-toolbox`    | `JetBrains Toolbox`                    |
| `microsoft-teams`      | `Microsoft Teams`                      |
| `adobe-acrobat-reader` | `Adobe Acrobat Reader`                 |
| `the-unarchiver`       | `The Unarchiver`                       |
| `1password`            | `1Password`                            |
| `philips-hue-sync`     | `Hue Sync`                             |
| `chatgpt`              | `ChatGPT`                              |
| `ticktick`             | `TickTick`                             |
| `superwhisper`         | `superwhisper`                         |
| `iina`                 | `IINA`                                 |
| `vnc-viewer`           | `VNC Viewer`                           |
| `appcleaner`           | `AppCleaner`                           |
| `whatsapp`             | `WhatsApp.localized/WhatsApp`          |

### Requirement: The app mappings live in the cask rows

The mappings SHALL be carried in the `AppName` field of each `ALL_CASKS` row and read through `cask_to_app()`, rather than duplicated into a second table inside the function. The array is already the place a cask is added or removed, so a separate table is a second source of truth that drifts the moment a row changes — and the scenario below that no mapping outlives its cask is then satisfied structurally instead of by remembering to edit two places.

#### Scenario: No mapping survives its cask

- **WHEN** a cask row is removed from `ALL_CASKS`
- **THEN** `cask_to_app()` contains no mapping for that token

### Requirement: A mapping can be a nested path

The mapping SHALL be able to express a nested path, not only a top-level bundle name. WhatsApp installs to `/Applications/WhatsApp.localized/WhatsApp.app`, so a mapping that can only yield `WhatsApp` produces a path that never exists and the app is reported pending on every single run.

#### Scenario: Nested app path resolves

- **WHEN** `cask_to_app "whatsapp"` is called on a host where WhatsApp is installed
- **THEN** the returned value combines with `/Applications` and `.app` into the real bundle path, so
  the existing-app check succeeds

### Requirement: An unknown cask uses the default derivation

For a cask token that appears in no `ALL_CASKS` row, `cask_to_app()` SHALL fall back to the token with each hyphen replaced by a space and the first letter of each word upper-cased; the rest of each word is unchanged.

#### Scenario: Unknown cask uses default derivation

- **WHEN** `cask_to_app "some-new-app"` is called
- **THEN** the function returns `Some New App`

### Requirement: Cask installation failures are accumulated, not fatal

If a `brew install --cask` command fails, the script SHALL increment the error counter and continue with the next cask. The script SHALL NOT exit on individual cask failures.

#### Scenario: One cask fails, others succeed

- **WHEN** `brew install --cask docker` fails but other casks succeed
- **THEN** an error is logged for docker, remaining casks are attempted, and the final error count includes the failure

### Requirement: Core casks are declared in one categorized array

The script SHALL declare its casks in a single `ALL_CASKS` array of
`token|AppName|Category|Description` rows. A row whose `Category` is not `Optional` is a core cask.
The script SHALL offer the pending casks through the adaptive prompt of the `fzf-cask-picker`
capability and install only the casks the user picks or confirms.

#### Scenario: All core casks installed on fresh Mac

- **WHEN** the user picks every pending core cask on a Mac with no apps installed
- **THEN** every core row in `ALL_CASKS` is installed via `brew install --cask`

#### Scenario: User declines core casks

- **WHEN** the user picks no cask, or declines the prompt
- **THEN** no core casks are installed and the script proceeds to the next group

### Requirement: The core cask set depends on the machine type

Every macOS render SHALL hold the same 23 core rows on `arm64` and `amd64`: Dev `visual-studio-code`, `docker-desktop`, `ghostty`, `jetbrains-toolbox`, `dbeaver-community`, `android-studio`; Browser `google-chrome`, `firefox`; Productivity `raycast`, `rectangle`, `ticktick`, `numi`, `the-unarchiver`, `tailscale-app`, `adobe-acrobat-reader`, `obsidian`; AI `claude`, `chatgpt`, `ollama-app`, `superwhisper`, `openusage`; Security `1password`; Media `iina`.

#### Scenario: Personal render on either architecture

- **WHEN** the install script is rendered for machine type `personal` on `arm64` or on `amd64`
- **THEN** `ALL_CASKS` holds exactly the 23 core rows, including
  `openusage|OpenUsage|AI|AI usage tracker`, and no `libreoffice` row and no `granola` row

#### Scenario: Conductor is not declared

- **WHEN** the install script is rendered for any machine type and architecture
- **THEN** `ALL_CASKS` contains no `conductor` row, and the script never uninstalls a Conductor that
  is already present

#### Scenario: Renamed tokens resolve

- **WHEN** the core cask group runs on a host where neither Docker Desktop nor Ollama is installed
- **THEN** the script installs the `docker-desktop` and `ollama-app` casks, and no row names
  `docker` or `ollama`

#### Scenario: Obsidian is a core Productivity cask

- **WHEN** the install script is rendered for any host
- **THEN** `ALL_CASKS` contains the row `obsidian|Obsidian|Productivity|Knowledge base`, and no brew
  pin or version-freeze entry names `obsidian`

#### Scenario: Obsidian already installed outside the script

- **WHEN** the core cask group runs on a host where `/Applications/Obsidian.app` already exists
- **THEN** `obsidian` is not counted as pending and is not reinstalled

#### Scenario: Android Studio is a core Dev cask

- **WHEN** the install script is rendered for any host
- **THEN** `ALL_CASKS` contains a row starting `android-studio|Android Studio|Dev|`, placed after
  `dbeaver-community`, and no brew pin or version-freeze entry names `android-studio`

### Requirement: A work render adds two core casks

A `work` render SHALL add `libreoffice` (Productivity) and `granola` (AI).

#### Scenario: Work render adds LibreOffice

- **WHEN** the install script is rendered for machine type `work`
- **THEN** `ALL_CASKS` holds the 23 core rows plus `libreoffice|LibreOffice|Productivity|Office suite`
  and `granola|Granola|AI|AI meeting notes`

### Requirement: Granola is a work-only cask with no version freeze

The `granola` cask SHALL render only for machine type `work`, including when the config has no
machine type, where it SHALL be absent. It SHALL have no `BREW_VERSIONS` row and no brew pin: it is a
GUI cask that updates itself (`auto_updates true`), and the freeze rule covers only formulae, CLI casks
and font casks. Its `AppName` is `Granola`, so the existing-app check looks for
`/Applications/Granola.app`.

#### Scenario: Granola has no version row

- **WHEN** the install script is rendered for machine type `work`
- **THEN** `BREW_VERSIONS` contains no row for `granola`, and no brew pin names `granola`

#### Scenario: Granola is absent without a machine type

- **WHEN** the install script is rendered from a config with no machine type
- **THEN** `ALL_CASKS` contains no `granola` row

#### Scenario: Granola already installed outside the script

- **WHEN** the core cask group runs on a work host where `/Applications/Granola.app` already exists
- **THEN** `granola` is not counted as pending and is not reinstalled
