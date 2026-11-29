# Spec Delta

## ADDED Requirements

### Requirement: Android SDK environment on macOS

On macOS, `dot_zshrc.tmpl` SHALL export `ANDROID_HOME="$HOME/Library/Android/sdk"` unconditionally and append `$ANDROID_HOME/platform-tools` and `$ANDROID_HOME/emulator` to PATH. It SHALL export `JAVA_HOME` as Android Studio's JBR, `/Applications/Android Studio.app/Contents/jbr/Contents/Home`, only when that directory exists. The Linux render SHALL contain none of this.

#### Scenario: macOS with Android Studio installed

- **WHEN** the macOS render is sourced and the Studio JBR directory exists
- **THEN** `ANDROID_HOME` is `$HOME/Library/Android/sdk`, PATH ends with its `platform-tools` and `emulator` directories, and `JAVA_HOME` is the JBR path

#### Scenario: macOS without Android Studio

- **WHEN** the macOS render is sourced and the Studio JBR directory does not exist
- **THEN** `ANDROID_HOME` and the PATH entries are still set and `JAVA_HOME` is not set by the zshrc

#### Scenario: Linux render

- **WHEN** `dot_zshrc.tmpl` is rendered for `linux`
- **THEN** it contains no `ANDROID_HOME`, Android PATH entry or `JAVA_HOME` export
