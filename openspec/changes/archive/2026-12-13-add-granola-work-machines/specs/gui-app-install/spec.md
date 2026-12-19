# Spec Delta

## MODIFIED Requirements

### Requirement: The core cask set depends on the machine type

Every macOS render SHALL hold the same 22 core rows on `arm64` and `amd64`: Dev
`visual-studio-code`, `docker-desktop`, `ghostty`, `jetbrains-toolbox`, `dbeaver-community`; Browser
`google-chrome`, `firefox`; Productivity `raycast`, `rectangle`, `ticktick`, `numi`,
`the-unarchiver`, `tailscale-app`, `adobe-acrobat-reader`, `obsidian`; AI `claude`, `chatgpt`,
`ollama-app`, `superwhisper`, `openusage`; Security `1password`; Media `iina`. A `work` render SHALL
add `libreoffice` (Productivity) and `granola` (AI).

#### Scenario: Personal render on either architecture

- **WHEN** the install script is rendered for machine type `personal` on `arm64` or on `amd64`
- **THEN** `ALL_CASKS` holds exactly the 22 core rows, including
  `openusage|OpenUsage|AI|AI usage tracker`, and no `libreoffice` row and no `granola` row

#### Scenario: Work render adds LibreOffice

- **WHEN** the install script is rendered for machine type `work`
- **THEN** `ALL_CASKS` holds the 22 core rows plus `libreoffice|LibreOffice|Productivity|Office suite`
  and `granola|Granola|AI|AI meeting notes`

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

## ADDED Requirements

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
