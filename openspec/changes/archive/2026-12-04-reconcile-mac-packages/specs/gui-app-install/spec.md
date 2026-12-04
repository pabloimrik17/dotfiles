# Spec Delta

## ADDED Requirements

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

Every macOS render SHALL hold the same 22 core rows on `arm64` and `amd64`: Dev
`visual-studio-code`, `docker-desktop`, `ghostty`, `jetbrains-toolbox`, `dbeaver-community`; Browser
`google-chrome`, `firefox`; Productivity `raycast`, `rectangle`, `ticktick`, `numi`,
`the-unarchiver`, `tailscale-app`, `adobe-acrobat-reader`, `obsidian`; AI `claude`, `chatgpt`,
`ollama-app`, `superwhisper`, `openusage`; Security `1password`; Media `iina`. A `work` render SHALL
add `libreoffice` (Productivity).

#### Scenario: Personal render on either architecture

- **WHEN** the install script is rendered for machine type `personal` on `arm64` or on `amd64`
- **THEN** `ALL_CASKS` holds exactly the 22 core rows, including
  `openusage|OpenUsage|AI|AI usage tracker`, and no `libreoffice` row

#### Scenario: Work render adds LibreOffice

- **WHEN** the install script is rendered for machine type `work`
- **THEN** `ALL_CASKS` holds the 22 core rows plus `libreoffice|LibreOffice|Productivity|Office suite`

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

## REMOVED Requirements

### Requirement: Core cask apps are installed with single confirmation

**Reason**: The core set no longer depends on the architecture: `conductor`, the only `arm64` row,
is removed because neither Mac has it. It now depends on the machine type instead (`libreoffice` on
`work` only), and `openusage` joins every host. The requirement is split into "Core casks are
declared in one categorized array" and "The core cask set depends on the machine type".

**Migration**: None on the hosts. A Mac that has Conductor keeps it, unmanaged by the script.
