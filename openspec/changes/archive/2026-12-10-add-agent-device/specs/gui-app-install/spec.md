# Spec Delta

## MODIFIED Requirements

### Requirement: The core cask set depends on the machine type

Every macOS render SHALL hold the same 23 core rows on `arm64` and `amd64`: Dev
`visual-studio-code`, `docker-desktop`, `ghostty`, `jetbrains-toolbox`, `dbeaver-community`,
`android-studio`; Browser `google-chrome`, `firefox`; Productivity `raycast`, `rectangle`,
`ticktick`, `numi`, `the-unarchiver`, `tailscale-app`, `adobe-acrobat-reader`, `obsidian`; AI
`claude`, `chatgpt`, `ollama-app`, `superwhisper`, `openusage`; Security `1password`; Media
`iina`. A `work` render SHALL add `libreoffice` (Productivity).

#### Scenario: Personal render on either architecture

- **WHEN** the install script is rendered for machine type `personal` on `arm64` or on `amd64`
- **THEN** `ALL_CASKS` holds exactly the 23 core rows, including
  `openusage|OpenUsage|AI|AI usage tracker`, and no `libreoffice` row

#### Scenario: Work render adds LibreOffice

- **WHEN** the install script is rendered for machine type `work`
- **THEN** `ALL_CASKS` holds the 23 core rows plus `libreoffice|LibreOffice|Productivity|Office suite`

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
