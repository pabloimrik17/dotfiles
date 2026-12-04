# Spec Delta

## MODIFIED Requirements

### Requirement: App Store apps are installed via mas CLI

The script SHALL define a list of Mac App Store apps with their numeric IDs and human-readable names:

- `1568924476` Mela

The script SHALL use `mas install <id>` to install each app.

Perplexity (`6714467650`) is no longer declared: it is installed on neither Mac. A Mac that has it
keeps it, unmanaged by the script.

#### Scenario: App Store apps installed on fresh Mac

- **WHEN** the user confirms the App Store group and is signed into the App Store
- **THEN** Mela is installed via `mas install`

#### Scenario: App already installed from App Store

- **WHEN** an app is already installed (e.g., Mela is in `/Applications/`)
- **THEN** `mas install` succeeds idempotently (mas skips already-installed apps)
