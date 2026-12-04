# Spec Delta

## ADDED Requirements

### Requirement: Mac App Store apps use the same adaptive prompt

Mac App Store apps SHALL use the same adaptive threshold behavior as casks (0 pending = skip, 1-3 =
direct prompt with description, 4+ = fzf picker). The `mas list` command SHALL be used to determine
which apps are already installed.

#### Scenario: Every MAS app already installed

- **WHEN** `mas list` output contains every declared app ID
- **THEN** the script prints "App Store apps: 1/1 installed" and skips without prompting

#### Scenario: One MAS app missing

- **WHEN** one MAS app is not in `mas list` output
- **THEN** the script prompts: "Install Mela (Recipe manager)? [Y/n]"

## REMOVED Requirements

### Requirement: MAS apps use the same adaptive pattern

**Reason**: Its scenarios assume two apps and use Perplexity as the example; Perplexity is no longer
declared, so Mela is the only app. Replaced by "Mac App Store apps use the same adaptive prompt",
which keeps the behavior.

**Migration**: None. The prompt behavior is unchanged.
