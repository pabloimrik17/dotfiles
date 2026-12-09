# ticker 5.2.1 → 5.3.0: upstream review (brew update 2026-12, group 11 "Utilities")

Read-only review, 2026-12-09.

- Installed: Intel 5.3.0 (pinned; `ticker --version` prints `ticker version 5.3.0`), work Mac 5.3.0 (main session, checked after the snapshot; `brew-sync-frozen` moved it from 5.2.1). Frozen row `achannarasappa/tap/ticker|5.3.0` (`.chezmoitemplates/brew-versions:4`).
- Snapshot candidate and current candidate are both 5.3.0, still the newest release and tag. `gh release list` and the releases API show v5.3.0 latest, `prerelease=false` and no drafts; the version-sorted tag list ends at `v5.3.0`.
- Neither host needs an upgrade. This file reviews the behaviour both hosts run now.
- Master is 3 commits past v5.3.0, all from 2026-06-28. They are marked "past 5.3.0, unreleased".

Sources:

- Release body v5.3.0 (its 7-commit list).
- `gh api compare v5.2.1...v5.3.0`: 7 commits, 33 files. Every non-test source diff was read from shallow clones at both tags: `cmd/root.go`, `internal/cli/cli.go`, `internal/common/common.go`, `internal/ui/ui.go`, `internal/ui/start.go`, `internal/updater/updater.go` (new), `internal/monitor/yahoo/unary/{unary.go,helpers-quote.go,helpers-currency.go}`, `go.mod`. `updater_test.go` was skimmed.
- `internal/asset/{asset.go,currency.go}` at v5.3.0, and `.goreleaser.yml`.
- `compare v5.3.0...master`, commit `4b9e66a4`, master `internal/updater/updater.go` and `internal/cache/cache.go`, PR #382 (body and diff), PR #372.
- `adrg/xdg` v0.5.3 `paths_darwin.go`.
- Tap `achannarasappa/tap` `ticker.rb` history (5.2.0, 5.2.1, 5.3.0) and the release `ticker-5.3.0-checksums.txt`.
- Local keg, `ticker --version`, `ticker --help`, and `~/Library/Caches/ticker/update-check.json` (75 bytes: a version cache).
- `openspec/explorations/brew-update-2026-09.md` §6.3.
- Never read: `~/.ticker.yaml` and `encrypted_private_dot_ticker.yaml.age`.

## 1. Per-release table

| version             | date       | what I read                                                                             | findings for us                                                                                                                                                                                                                          |
| ------------------- | ---------- | --------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| v5.3.0              | 2026-06-21 | body in full; all 7 commits of `compare v5.2.1...v5.3.0`; every non-test source diff    | TUI update check, whose "update available" notice is permanently wrong on release builds (§2.1). Minor-currency support plus new `currency` validation (#372, §2.3). Go 1.26.4, govulncheck, CI hooks (§2.6).                            |
| master (unreleased) | 2026-06-28 | `compare v5.3.0...master` (3 commits), `4b9e66a4` patch, master `updater.go`/`cache.go` | Past 5.3.0, unreleased. Reference-data cache `cache.json` and `--no-cache`/`--debug` flags (#376). Position-weight fix for minor/non-display currencies (`4b9e66a4`, §2.4). Dependency bumps. Open PR #382 fixes §2.1 and is not merged. |

## 2. Findings

### 2.1 Update check on every TUI start, with a notice that never clears on release builds

- Class: breaking (behaviour change with no opt-out; already live on both hosts).
- Lands in: the tool itself (upstream PR #382). Nothing for dotfiles.
- When it runs:
    - `Init` batches `updater.Check(...)` on TUI start: `internal/ui/ui.go:117-136@v5.3.0`.
    - It re-checks every 3 h in-session: `ui.go:350-356`, `updateCheckTick` `ui.go:444-448`.
    - It runs through `tea.Batch`, so it is asynchronous and errors return `""`. Startup is not delayed or broken.
    - It runs in the TUI only. `updater` is referenced only from `ui.go:15,134,354`, so `ticker print` and `print summary` never check.
- What it fetches:
    - `GET https://api.github.com/repos/achannarasappa/ticker/releases/latest` (`internal/cli/cli.go:122@v5.3.0`) with a 5 s timeout (`updater.go:86`).
    - Result cached for 3 h (`updater.go:13,33-41`) at `xdg.CacheHome/ticker/update-check.json` (`updater.go:22`).
    - Skipped only when the version is `"v0.0.0"` (`updater.go:26-30`).
- Why the notice is permanent:
    - `updater.go:35,50` compare the raw strings `latest != currentVersion`.
    - `latest` is the GitHub `tag_name` `v5.3.0`.
    - `currentVersion` is `cmd.Version`, which `.goreleaser.yml` (build-mac ldflags) injects as `{{.Version}}`, without the `v`. On this host, `ticker --version` prints `5.3.0`.
    - So the strings never match. The host cache file holds `{"checked_at":"2026-12-09T14:54:36…","latest_version":"v5.3.0"}`.
    - At width ≥80 (`ui.go:387`) the footer then shows `↑ v5.3.0 available` instead of the `↻  <last refresh time>` timer (`ui.go:409-412,428`). This is inferred from source; the TUI was not run.
- Upstream fix: PR #382 ("fix: stop showing an update notice on the latest release") has been open since 2026-08-25 and is not merged. Master `updater.go:49-55` still compares raw strings.
- No opt-out:
    - The `rootCmd` flags at `cmd/root.go:61-70@v5.3.0` have no switch, and `ticker --help` confirms it.
    - The `Config` struct (`internal/common/common.go:18-35`) has no key for it.
    - `updater.go` reads no env var.
- What we would do: nothing in dotfiles. Owner question §5.1.

### 2.2 Corrections to exploration §6.3 (`openspec/explorations/brew-update-2026-09.md:304-317`)

- Class: nothing to do; fact correction for the proposal.
- Lands in: this change's proposal text.

| exploration claim                                                                    | at v5.3.0                                                                                               | evidence                                                        |
| ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| update check at every start                                                          | true, TUI only                                                                                          | §2.1                                                            |
| 5 s timeout                                                                          | true                                                                                                    | `updater.go:86`                                                 |
| 3 h cache                                                                            | true                                                                                                    | `updater.go:13`                                                 |
| file `$XDG_CACHE_HOME/ticker/cache.json`                                             | **false**: the file is `update-check.json`; `cache.json` is master's unreleased `internal/cache` (#376) | `updater.go:22@v5.3.0`; `internal/cache/cache.go:55-56@master`  |
| `cache.New(fs, cacheFilePath, true)` hard-coded, so `--no-cache` does not disable it | **not in 5.3.0**: master only. v5.3.0 has no `internal/cache` package and no `--no-cache` flag          | `updater.go:30@master`; `root.go:61-70@v5.3.0`; `ticker --help` |
| skipped only for `v0.0.0`                                                            | true                                                                                                    | `updater.go:26-30`                                              |
| no flag or config key to disable it                                                  | true                                                                                                    | §2.1                                                            |
| footer timer replaced by the notice                                                  | true                                                                                                    | `ui.go:409-412`                                                 |
| notice becomes permanent once 5.4.0 ships                                            | **wrong**: permanent now, on 5.3.0 itself                                                               | §2.1                                                            |
| `$XDG_CACHE_HOME`                                                                    | resolves to `~/Library/Caches` on these hosts                                                           | §3                                                              |

What we would do: carry this table into the proposal and leave the exploration file alone.

### 2.3 Minor-currency support and a new `currency` validation (#372)

- Class: breaking (conditional on the config).
- Lands in: host config (`~/.ticker.yaml`, owner-managed). Not read.
- Validation: `currency` must now be blank or exactly 3 upper-case letters. Otherwise ticker exits with "invalid config: Display currency may only be an ISO 4217 major currency or blank (eg GBP not GBp; default: USD)" (`internal/cli/cli.go:85-87@v5.3.0`).
- Quote handling:
    - Quote currency codes are no longer upper-cased: `helpers-quote.go:23`, `unary.go:94@v5.3.0`. A GBp quote stays GBp.
    - Minor-currency rates are derived as major rate × 10^-2 (`unary.go:157-163`) for AUD, CAD, CHF, CNY, EUR, GBP, HKD, INR, TWD, USD and ZAR (`helpers-currency.go:19-41`).
    - Before 5.3.0 a pence-quoted price got the pound rate, so its converted value was 100× too high. This is inferred from the diff.
- Impact on us: the spec's key list has no `currency`. Both hosts already start ticker on 5.3.0, so a failing value would already show.
- What we would do: nothing; the owner confirms (§5.2).

### 2.4 Position weights skewed for non-USD positions (bug present in 5.3.0, fix unreleased)

- Class: candidate (awareness). The fix is past 5.3.0 and unreleased.
- Lands in: the tool itself; host config if worked around.
- The bug:
    - Weight = `asset.Position.Value / positionSummary.Value` (`internal/asset/asset.go:119-127@v5.3.0`).
    - With `currency` unset, `currency.go:68-75` leaves the position value in the quote currency (`QuotePrice: 1.0`) and converts only the summary to USD (`SummaryValue: rate`).
    - So any position not quoted in USD gets a numerator and denominator in different currencies. The same happens with `currency` plus `currency-summary-only` (`currency.go:46-55`).
    - `asset.go` is identical at v5.2.1, so this predates the range. #372 makes it visible for GBp-style quotes.
- Fix: `4b9e66a4` on master (2026-06-28) uses the display-currency value as the numerator. It is unreleased.
- Affects: the weight column under `show-positions` and the weights in `ticker print` (the manual row says "weights per position").
- Possible workaround: set `currency` explicitly without `currency-summary-only`. That routes through `currency.go:57-66` (`QuotePrice: rate`, `SummaryValue: 1.0`), but it converts every displayed price. Inferred from source, untested.
- What we would do: nothing until a release carries `4b9e66a4`, or apply the workaround if the owner asks (§5.2).

### 2.5 Cobra `completion` subcommand (pre-existing)

- Class: candidate (low value).
- Lands in: dotfiles, if wanted.
- Evidence: `ticker --help` lists `completion`. The formula installs `bin/ticker` only.
- What we would do: nothing, unless the owner wants zsh completion for `ticker`.

### 2.6 Build and CI only

- Class: nothing to do.
- Lands in: —
- Changes: Go `1.26.0`→`1.26.4` (`go.mod:3`); govulncheck added as a `tool`; `.githooks/`; `lint-pr-title.yml`. Three `coverprofile.out` files were committed by accident and are removed on master.
- `golang.org/x/telemetry` is new in `go.mod:224` as `// indirect`. It comes in through the govulncheck `tool` block, and `rg "x/telemetry" --type go -g '!*_test.go'` finds no import. It is a build tool only, not in the binary.
- What we would do: nothing.

## 3. Our surface, checked at the candidate tag (v5.3.0)

- **`ticker-config`: `~/.ticker.yaml` first in lookup precedence.** Still true for the default search; unchanged since v5.2.1 (the `cli.go` diff touches only lines 85-87 and 122). Order in `getConfigPath` (`internal/cli/cli.go:239-262@v5.3.0`):
    1. An explicit `--config` wins (`:241-243`).
    2. Otherwise viper searches `$HOME`, `.`, `xdg.ConfigHome`, then `xdg.ConfigHome/ticker` for name `.ticker`, type yaml (`:245-255`).
    - On these hosts `xdg.ConfigHome` is `~/.config`: `dot_zshrc.tmpl:8` exports `XDG_CONFIG_HOME` unconditionally.
- **Keys in the config struct (`internal/common/common.go@v5.3.0`):** all still present.
    - `interval` `:19`, `watchlist` `:20`, `lots` `:21`, `show-separator` `:22`, `show-tags` `:23`, `show-fundamentals` `:24`, `show-summary` `:25`, `show-positions` `:27`, `sort` `:28`, `groups` `:33`.
    - Group `name`/`lots`: `:47-52`. Lot `symbol`/`unit_cost`/`quantity`/`fixed_cost`: `:102-107`.
    - `sort` value `value` is still documented (`cmd/root.go:70`).
    - Lot validation is unchanged (`cli.go:53-71`). The only new validation is `currency` (§2.3).
- **`ticker-install`:** still true.
    - `brew tap-info`: `achannarasappa/tap` is trusted, formula `achannarasappa/tap/ticker`.
    - Repo: `BREW_TAPS` `run_onchange_install-packages.sh.tmpl:148`, `BREW_PACKAGES` `:172`, `pkg_bin` `:239` → `ticker`. The binary name is unchanged.
    - The non-macOS hint (release binaries) holds: linux tarballs, .deb and .rpm are published for 5.3.0.
- **Manual rows** (`docs/manual.html:2295-2315`):
    - `ticker` (TUI): still true; the footer notice is from §2.1.
    - `Tab`/`⇧+Tab` cycle groups: still true (`ui.go:148-152`).
    - `ticker print` JSON: still true (`root.go:34-40`; `--format` defaults to JSON, `:72`). Weights are affected by §2.4.
- **`XDG_CACHE_HOME`:**
    - The repo never exports it. `rg` finds it only in exploration §6.3 and an archived design note saying it is left at its default.
    - It is unset in an interactive zsh on Intel.
    - adrg/xdg v0.5.3 on darwin then uses `~/Library/Caches` (`paths_darwin.go`, `cacheHome = EnvPath(XDG_CACHE_HOME, ~/Library/Caches)`).
    - So the cache is `~/Library/Caches/ticker/update-check.json`, which exists on Intel (dir created 2026-11-30).
    - Work Mac: the same, inferred from the template (`dot_zshrc.tmpl:8` is unconditional, and no `XDG_CACHE_HOME`).
- **Network at TUI start, v5.3.0 vs v5.2.1:** one new call, `api.github.com` (§2.1). Pre-existing hosts: `raw.githubusercontent.com` (symbols.csv), Yahoo (`query1`, `query2`, `finance`, `consent`), Coinbase REST and WebSocket (`cli.go:121-128`).

## 4. Formula (installed 5.3.0 = candidate 5.3.0; diff 5.2.1 → 5.3.0)

- **Tap history (`achannarasappa/tap` `ticker.rb`):** 5.2.1 `a09f97f1` (2026-04-27) → 5.3.0 `b2565822` (2026-06-21). The local tap clone is at `b2565822`, which is upstream HEAD (last tap commit 6 months ago).
- **Diff:** `version`, 5 URLs and 5 `sha256` lines only. The formula is GoReleaser-generated.
- **Dependencies and build dependencies:** none. No bottle (`bottle: {}`).
- **Prebuilt tarballs per arch:**
    - `mac-amd64` (Intel): `bc764ccb3681fcdb996bf342c7344696774621a1873be6ed5c31275d61de3695`, which equals `ticker-5.3.0-checksums.txt`.
    - `mac-arm64`: `44204575…ded71a`, which matches.
    - `linux-amd64`, `linux-armv6`, `linux-arm64`.
- **Files installed:** `bin/ticker` only, plus LICENSE, README.md and sbom (keg `/usr/local/Cellar/ticker/5.3.0`). No completions (see §2.5), no caveats, no `test do` block.

## 5. Open questions for the owner

1. **Update notice.** Both hosts show `↑ v5.3.0 available` in place of the refresh timer until upstream merges #382 and cuts a release. There is no in-tool switch. Options:
    - Accept it.
    - Comment on or upvote achannarasappa/ticker#382.
    - Block `api.github.com` for ticker (disproportionate).
    - Recommended: accept, and note it in the manual row.
2. **Currency.** Does the portfolio hold lots quoted outside USD, including GBp-style minor units, or set `currency`?
    - If it holds non-USD lots, 5.3.0 shows skewed weights (§2.4). Options: wait for a release containing `4b9e66a4`, or set `currency` explicitly (untested).
    - If it sets `currency`, the value must be blank or 3 upper-case letters (§2.3).
3. **Exploration corrections.** Should the proposal carry the §2.2 corrections, so the stale `cache.json`/`--no-cache` claims and the "permanent after 5.4.0" claim do not propagate?
