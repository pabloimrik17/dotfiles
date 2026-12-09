# llmfit 1.1.16 → 1.1.22: upstream review (brew update 2026-12, group 11 "Utilities")

Read-only review, 2026-12-09. Installed: Intel 1.1.16 (pinned, `brew info`; `llmfit --version` = `llmfit 1.1.16`), work Mac 1.1.20 (main session, checked after the snapshot; `brew-sync-frozen` moved it). Frozen row `AlexsJones/llmfit/llmfit|1.1.16` (`.chezmoitemplates/brew-versions:9`). Snapshot candidate 1.1.20; current upstream and tap HEAD 1.1.22. 1.1.21 and 1.1.22 are past the snapshot. The tap never published 1.1.21 (§2.1). Range that matters: v1.1.17 → v1.1.22 for Intel, v1.1.21 → v1.1.22 for the work Mac. v1.1.16 was read as context only.

Sources:

- Release bodies v1.1.16 to v1.1.22, read in full (`gh release view`). The v1.1.18 body is 40,120 bytes: a 9.3 KB changelog plus the "What's Changed / New Contributors" block printed 3 times. All three copies were read and checked byte-identical, apart from trailing whitespace.
- Shallow clones at v1.1.16 and v1.1.22:
    - diff of the `Cli` struct and `Commands` enum (`llmfit-tui/src/main.rs`)
    - `rg` for `dirs::*`, `ureq`, `LLMFIT_*` env vars, URLs and written file names
    - `mcp_server.rs`, `cluster.rs`, `cluster_cli.rs`, `docs/json-output.md`, the `docs/tui.md` diff, the `skills/llmfit-advisor/SKILL.md` diff, `Cargo.toml` and `Cargo.lock`
- `dirs` crate 6.0.0 vs 7.0.0 source, from crates.io.
- Tap `AlexsJones/homebrew-llmfit`: `Formula/llmfit.rb` history (8 commits) and the local tap clone.
- Release assets and `.sha256` files for 1.1.22, the local keg `/usr/local/Cellar/llmfit/1.1.16`, and PyPI `llmfit` (JSON API).
- Not read: individual PR pages. Fixes cited only from release notes are labelled "release-note-only". `llmfit-desktop`, `llmfit-web` and `llmfit-python` were not read; none ships through the tap.

## 1. Per-release table

| version | date       | what I read                       | findings for us                                                                                                                                                                                                                                                                                                                      |
| ------- | ---------- | --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| v1.1.16 | 2026-09-19 | body in full (11.5 KB)            | Context only; both hosts have it. HF cache lookup honours `HF_HUB_CACHE`/`XDG_CACHE_HOME` (#1051). Concurrency estimator (#999). Storage planning (#1023).                                                                                                                                                                           |
| v1.1.17 | 2026-10-08 | body in full (7.7 KB)             | `--memory-percent`/`--ram-percent` (#1089). TUI mouse (#1110). `search` honours `--json` (#1113). `recommend` rejects unknown filter values (#1114, release-note-only). Work Mac already has this.                                                                                                                                   |
| v1.1.18 | 2026-10-28 | body in full (40 KB, see Sources) | `fit --show-incompatible` (#1143). LM Studio bench provider (#1129). Sizing flags made `global` (#1172). `--memory`/`--ram` parse-validated (#1160). Quiet exit on a closed pipe (#1185). Multi-word search ANDs its words (#1188). `dirs` 6→7 (#1138, Windows-only). MCP `plan_hardware` errors (#1193). Work Mac already has this. |
| v1.1.19 | 2026-11-03 | body in full (6.6 KB)             | Cluster mode preview: new `cluster` subcommand and `cluster.toml` (#1224/#1225/#1228). "Avoid collecting unrelated process information" (#1200, release-note-only). `supports_tp` semantics change the TP filter and API results (f01092f, release-note-only). Work Mac already has this.                                            |
| v1.1.20 | 2026-11-03 | body in full (1.7 KB)             | Cluster fixes; NVFP4/MXFP4 no longer offered as llama.cpp fits (#1230, release-note-only). Work Mac runs this.                                                                                                                                                                                                                       |
| v1.1.21 | 2026-11-23 | body in full (7.2 KB)             | Past the snapshot; no tap formula. `bench --tool-calls` (#1173). `system --json` adds `gpu_available_gb`, `free_vram_gb`, `memory_bandwidth_gbps` (#1258, release-note-only). `share` GitHub requests time out (#1265). `toml` 0.8→1.1 (#1245).                                                                                      |
| v1.1.22 | 2026-12-02 | body in full (8.2 KB)             | Past the snapshot. `--codes`, and display strings deprecated in fit/recommend/info JSON (#1299). MCP `estimate_concurrency` (#1309). Resumable TUI bench (#1282, #1288). Cluster pipeline parallelism (#1241). `docs/json-output.md` contract (#1276).                                                                               |

## 2. Findings

### 2.1 The tap skipped 1.1.21; its HEAD is 1.1.22

- Class: candidate (version choice).
- Lands in: dotfiles (`.chezmoitemplates/brew-versions` row).
- Evidence: `Formula/llmfit.rb` history in `AlexsJones/homebrew-llmfit`:
    - 1.1.16 `1ed36865b8` (09-19), 1.1.17 `00bcfff707`, 1.1.18 `c55780b320`, 1.1.19 `ef805e8f63`, 1.1.20 `52f9101f13` (11-03)
    - 1.1.22 `04d7a3d86c` (2026-12-07, five days after the release)
    - No commit for 1.1.21.
    - The local tap clone is at `04d7a3d` (`brew tap-info` HEAD), and `brew info` reports stable 1.1.22.
- What we would do: freeze at 1.1.22. A host that installs or upgrades from the tap today gets 1.1.22; 1.1.20 now exists only in tap history. Owner question §5.1.

### 2.2 JSON display strings deprecated; `--codes` added (v1.1.22, #1299)

- Class: candidate. Nothing breaks now; the default flips in the next major release.
- Lands in: dotfiles (`docs/manual.html`, row `llmfit recommend --json`).
- Evidence:
    - `--codes` global flag: `llmfit-tui/src/main.rs:224-231@v1.1.22`.
    - It requires JSON and works only on fit/recommend/info: `main.rs:4240-4256@v1.1.22`.
    - Without `--codes` the CLI keeps the legacy strings ("Good", "GPU", "llama.cpp"): test `cli_json_keeps_legacy_vocab_while_shared_uses_codes`, `display.rs:1349-1371@v1.1.22`.
    - Deprecation note: `docs/json-output.md:244-247@v1.1.22` ("The next major release prints the machine codes by default", issue #803).
- What we would do: nothing is required, because no script of ours parses the output. Optionally add a line to the manual row naming `--codes` for stable codes.

### 2.3 New `cluster` subcommand writes `cluster.toml` (v1.1.19)

- Class: candidate (spec scope). We have no Ray cluster.
- Lands in: `openspec/specs/llmfit-install` (never-invoke list), only if the owner wants it named there.
- Evidence:
    - `ClusterAction::{Init{--ray-url}, Status, Clear}`: `llmfit-tui/src/cluster_cli.rs:11-22@v1.1.22`.
    - Config path `dirs::config_dir()/llmfit/cluster.toml`, which is `~/Library/Application Support/llmfit/cluster.toml` on macOS: `llmfit-core/src/cluster.rs:8-10,341-342@v1.1.22`.
    - Reads `RAY_AUTH_TOKEN`/`RAY_AUTH_TOKEN_PATH`/`~/.ray/auth_token`: `cluster.rs:613-618`.
    - HTTP GET to a user-supplied Ray Dashboard URL: `cluster.rs:448`.
    - Every run stats the path and prints a stderr hint if the file exists: `main.rs:1371-1378`. `--no-cluster` skips this (`main.rs:1290-1292`).
    - The `cluster` subcommand never auto-starts the dashboard: `main.rs:4301`.
- What we would do: nothing, unless §5.2 says otherwise.

### 2.4 MCP server: `estimate_concurrency` tool added (v1.1.22); the server itself predates the range

- Class: candidate.
- Lands in: dotfiles (Claude Code MCP config), only if adopted.
- Evidence:
    - `llmfit serve --mcp` runs MCP on stdio: `main.rs:1033-1035@v1.1.22`, the same flag as `main.rs:955-957@v1.1.16`.
    - Tools at v1.1.22 (`llmfit-tui/src/mcp_server.rs:121-380`): `get_system_specs`, `recommend_models`, `search_models`, `plan_hardware`, `estimate_concurrency` (new, `:261`), `get_runtimes`, `get_installed_models`. v1.1.16 had the other six (`mcp_server.rs:107-285@v1.1.16`).
    - No download, run or bench tool.
- Conflict: `llmfit-install` says the dotfiles never invoke llmfit, `serve` included. Registering it makes Claude Code spawn `llmfit serve --mcp`.
- What we would do: nothing, unless the owner decides to register it (§5.3).

### 2.5 Agent skill `skills/llmfit-advisor` (pre-existing; vocabulary fix in range)

- Class: candidate, leaning no.
- Lands in: — (or agentic-task if adopted).
- Evidence:
    - The OpenClaw-format `SKILL.md` frontmatter installs via `"formula": "llmfit"`, the bare core formula, which builds from source on Intel. That contradicts our tap install (`skills/llmfit-advisor/SKILL.md` frontmatter @v1.1.22).
    - The 1.1.16→1.1.22 diff only fixes the `fit_level`/`run_mode` vocabulary (#1301).
- What we would do: not adopt; the manual already documents the same commands.

### 2.6 Stricter argument handling (v1.1.17 to v1.1.18)

- Class: nothing to do. These changes would break scripts, but no script, alias or hook invokes llmfit (§3).
- Lands in: —
- Evidence:
    - `--memory`/`--ram` now run through `parse_memory_arg` and fail on bad sizes: `main.rs:46-50,238-256@v1.1.22`; at v1.1.16 they were plain strings (`--memory`/`--ram` `#[arg(long, value_name = "SIZE")]`, CLI diff).
    - The sizing flags became `global = true`, so they are accepted after the subcommand (CLI diff, #1172).
    - Release-note-only: `recommend` rejects unknown filter values (#1114); `claim --quant` rejects unknown labels (#1162); quiet exit on a closed stdout pipe (#1185).
- What we would do: nothing.

### 2.7 `dirs` 6.0.0 → 7.0.0 (v1.1.18, #1138)

- Class: nothing to do. The macOS paths are unchanged.
- Lands in: —
- Evidence:
    - The only source change in `dirs-7.0.0/src` vs `dirs-6.0.0/src` is `win.rs` `preference_dir`. The README changelog "### 7" names only that Windows change.
    - `Cargo.lock` keeps `dirs-sys 0.5.0` at both tags.
    - `custom_models.json` stays at `dirs::data_dir()/llmfit` (`update.rs:70-72`, `models.rs:2386-2391@v1.1.22`).
- What we would do: nothing.

### 2.8 Other features arriving with the upgrade

- Class: nothing to do.
- Lands in: —
- Evidence:
- `--memory-percent`/`--ram-percent` (`main.rs:245,255@v1.1.22`). On unified memory, `--ram-percent` also caps VRAM.
- `fit --show-incompatible` (`main.rs:507`).
- `bench --tool-calls` (`main.rs:1083`) and `--provider lmstudio` (CLI diff; `docs/tui.md` adds `LMSTUDIO_HOST`, `LMSTUDIO_API_KEY`).
- Resumable TUI bench: `c` runs the remaining models. The cache stays at `~/.config/llmfit/bench-cache.json` (`tui_app.rs:5263-5264@v1.1.22`, the same path as `tui_app.rs:4847-4848@v1.1.16`).
- `system --json` gets extra fields (release-note-only).
- `async-nats` 0.50→0.52 is optional, behind feature `nats` (`llmfit-tui/Cargo.toml:19-21,41`). `release.yml:106-108` builds without `--features`, so it is not in the shipped binary.
- What we would do: nothing.

## 3. Our surface, checked at the candidate tag (v1.1.22)

- **`BREW_TAPS` `AlexsJones/llmfit`:** still true. `brew tap-info` gives remote `https://github.com/AlexsJones/homebrew-llmfit`, formula `alexsjones/llmfit/llmfit`, `trusted: true`.
- **`BREW_PACKAGES` `AlexsJones/llmfit/llmfit`, `pkg_bin` → `llmfit`** (`run_onchange_install-packages.sh.tmpl:172,240`): still true. The formula runs `bin.install "llmfit"`, so the binary name is unchanged.
- **Frozen row `1.1.16`:** Intel matches it. The work Mac (1.1.20) is above it. The tap now serves 1.1.22 (§2.1).
- **Non-macOS hint `uv tool install -U llmfit`** (`run_onchange_install-packages.sh.tmpl:2741`): still true. PyPI `llmfit` is at 1.1.22, and `llmfit-python/pyproject.toml:2` has `name = "llmfit"`.
- **Manual row `llmfit` (TUI):** still true; no subcommand opens the TUI. Pre-existing nuance, not new in the range:
    - Unless `--no-dashboard` is given, the TUI spawns `llmfit --no-dashboard serve --host 127.0.0.1 --port 8787` and writes `dashboard.pid` to `~/Library/Application Support/llmfit/` (`main.rs:4296-4305,1682-1740,1588-1600@v1.1.22`).
    - The same logic is at `main.rs:3711-3715@v1.1.16`.
    - `LLMFIT_DASHBOARD_HOST`/`_PORT` override it.
- **Manual rows `llmfit fit`, `llmfit recommend --json`, `llmfit info <model>`, `llmfit doctor`:** still true.
    - All four are `Commands` variants at v1.1.22.
    - All are in `is_readonly_subcommand` (`main.rs:1627-1646`), so they never start the dashboard.
    - `doctor` is still "Output is Markdown" (`main.rs:394`).
    - `recommend --json`: see §2.2.
- **Manual note "subcommands below are all read-only":** still true for those four rows.
- **Spec: no managed config; `LLMFIT_CUSTOM_MODELS`, `OLLAMA_CONTEXT_LENGTH`, `custom_models.json` under `~/Library/Application Support/llmfit/`:** still true.
    - `models.rs:2386-2391`, `main.rs:1529`, `update.rs:70-72`.
    - `LLMFIT_*` env-var set at v1.1.22 equals v1.1.16: `BENCH_STORE`, `CUSTOM_MODELS`, `DASHBOARD_HOST`, `DASHBOARD_PORT`, `DDR_BANDWIDTH`, `DEBUG`, `GH_CLIENT_ID`, `HARDWARE_PROFILES`, `MODELS_DIR`, plus test-only vars.
- **New files llmfit may write:**
    - New in the range: only `cluster.toml` (§2.3).
    - Pre-existing: `filters.json`, `theme`, `download_history.json`, `github_token` (config_dir); `hf_models_cache.json`, `custom_models.json`, `dashboard.pid` (data_dir); `benchmarks/` (data_local_dir); `~/.config/llmfit/bench-cache.json` (hard-coded).
- **Never invoked automatically; `update-extra` has no llmfit step:** still true.
    - In the repo, `llmfit` appears only in `docs/manual.html`, `.chezmoitemplates/brew-versions`, `run_onchange_install-packages.sh.tmpl`, `README.md` and `tests/*.test.ts`.
    - The files that define `update-extra` have no `llmfit` line.
- **`download`/`run`/`serve`/`bench`/`update` still exist:** true (`Commands` variants at v1.1.22). The only new subcommand is `cluster`.
- **Network at startup:** nothing new. Negative search results:
    - No `releases/latest`, `telemetry`, `posthog` or `sentry` hits at v1.1.22.
    - External hosts are unchanged vs v1.1.16: huggingface.co, github.com/api.github.com (`share`), localmaxxing.com.
    - The localmaxxing leaderboard is fetched only when the `b` view opens (`tui_events.rs:1147` → `tui_app.rs:2656,2953`).
    - Pre-existing localhost traffic: the dashboard spawn, and probes of local runtimes (Ollama etc.).
    - New outbound calls only under `cluster init --ray-url` and `bench --tool-calls` (to a local runtime, `tool_probe.rs:128`).

## 4. Formula (installed 1.1.16 vs candidate 1.1.22)

- **Formula diff `1ed36865b8` → `04d7a3d86c`:** `version` and the four `sha256` lines only. Same structure, same `install`/`test`.
- **Dependencies and build dependencies:** none, at both versions (`brew info --json=v2`).
- **Bottles:** none (`bottle: {}`). The formula downloads prebuilt tarballs:
    - macOS: arm64 `aarch64-apple-darwin`, Intel `x86_64-apple-darwin`.
    - Linux: `aarch64-unknown-linux-musl`, `x86_64-unknown-linux-musl`.
- **x86_64 macOS at 1.1.22:** published. `llmfit-v1.1.22-x86_64-apple-darwin.tar.gz` (7,799,362 bytes) has sha256 `bc01359bf162b59202c79b5a02b8d22e52ff70bd99cf708cae3490c421483d0e`, which equals the formula, the release `.sha256` file and the GitHub asset digest. The arm64 sha `c52127f8…433c` also matches.
- **Release assets at every tag in the range:** 9 targets, each with a `.sha256`. Besides the four above: aarch64/x86_64 Windows, aarch64/x86_64 linux-gnu, riscv64gc linux-gnu.
- **Files installed:** `bin/llmfit` only, plus LICENSE, README.md and sbom (keg `/usr/local/Cellar/llmfit/1.1.16`). No completions: there is no `clap_complete` dependency and no completion subcommand. No caveats. `test do` runs `llmfit --help`.

## 5. Open questions for the owner

1. **Freeze row target.** The tap skipped 1.1.21, and its HEAD is 1.1.22 (§2.1).
    - Raise to 1.1.22: both hosts move.
    - Or 1.1.20: matches the work Mac, but a fresh install from the tap gets 1.1.22 plus a drift warning.
    - Recommended: 1.1.22.
2. **`llmfit-install` spec scope.**
    - Should the never-invoke list also name `cluster init` (it writes `cluster.toml`)?
    - Should the spec or manual say that the TUI itself starts a localhost `serve` dashboard (pre-existing; `--no-dashboard` turns it off)?
3. **MCP server.** Register `llmfit serve --mcp` for Claude Code? Seven read-only tools. It contradicts the spec's "never invoked automatically, `serve` included" (§2.4).
4. **Manual row `recommend --json`.** Mention `--codes` now, before the next major release flips the default (§2.2)?
