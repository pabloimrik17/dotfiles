# 1password-cli (op) — brew update 2026-12, group 9 "Secrets and network" (review only)

Reviewed 2026-12-08. Read-only: nothing installed, upgraded, pinned or run. `op` is closed source, so there is no upstream source at a tag to read. Primary sources are 1Password's release notes and docs, plus the homebrew-cask git history.

## Versions

- Installed: 2.41.0 on both hosts, pinned (`brew info --cask --json=v2 1password-cli`: `pinned_version 2.41.0`, `/usr/local/bin/op -> Caskroom/1password-cli/2.41.0/op` on Intel).
- Candidate: **2.43.0 is the newest stable.** The cask livecheck endpoint returns `{"version":"2.43.0"}`. https://app-updates.agilebits.com/check/1/0/CLI2/en/0/N
- Stable releases in range: 2.41.1, 2.42.0, 2.43.0. There is no 2.44.0 stable.
- Betas newer than 2.43.0: 2.44.0-beta.01/02 and 2.45.0-beta.01 (2026-12-03). The `1password-cli@beta` cask is at 2.45.0-beta.01. https://github.com/Homebrew/homebrew-cask/blob/main/Casks/1/1password-cli@beta.rb
- Date mismatch for 2.43.0: product_history says released 2026-11-23, while releases.1password.com and the cask bump both say 2026-12-01. Probably a staged rollout. It doesn't matter for us.
    - https://app-updates.agilebits.com/product_history/CLI2
    - https://releases.1password.com/developers/cli/

## Cask history (Casks/1/1password-cli.rb), 2.41.0 to 2.43.0

| Commit                                                                                    | Change                        |
| ----------------------------------------------------------------------------------------- | ----------------------------- |
| https://github.com/Homebrew/homebrew-cask/commit/f3647eb6da                               | 2.41.0 (baseline)             |
| https://github.com/Homebrew/homebrew-cask/commit/abf13ee45a | 2.41.1: version + sha256 only |
| https://github.com/Homebrew/homebrew-cask/commit/672ba46977 | 2.42.0: version + sha256 only |
| https://github.com/Homebrew/homebrew-cask/commit/da298e8111 | 2.43.0: version + sha256 only |

The rest of the cask is byte-identical between f3647eb6da and main:

- `url` stays `cache.agilebits.com/dist/1P/op2/pkg/v#{version}/op_#{os}_#{arch}_v#{version}.zip`; `arch` stays arm64/amd64.
- No `depends_on` (no macOS minimum, no arch restriction), and no `auto_updates`.
- `conflicts_with` is still `1password-cli@1` and `1password-cli@beta`.
- `binary "op"`, `generate_completions_from_executable "op", "completion"`, `zap trash: ~/.config/op`, and the livecheck JSON on app-updates are all unchanged.

Source: https://github.com/Homebrew/homebrew-cask/blob/main/Casks/1/1password-cli.rb

The 2.43.0 zips for both arches exist: `HEAD op_darwin_amd64_v2.43.0.zip` and `op_darwin_arm64_v2.43.0.zip` both return 200. The cask is a prebuilt vendor zip, so Intel Tier 3 (building from source) does not apply.

Installing or upgrading regenerates zsh completion: brew runs `op completion zsh` and writes `/usr/local/share/zsh/site-functions/_op`, which is present now.

## Release digest (stable)

Sources: https://app-updates.agilebits.com/product_history/CLI2 and https://releases.1password.com/developers/cli/

- **2.41.1** (2026-10-21)
    - Go 1.26.10 security fixes.
    - The linux CLI base image was hardened (Docker only).
    - `op read` help gains an example of reading a file attachment.
- **2.42.0** (2026-11-03/04)
    - `op environment secret list` is GA.
    - `op item get/read/run/inject` return address fields that have empty parts. Before, these failed.
    - `op environment` help says "secrets", not "variables".
    - 12 new shell plugins: npm and pnpm, Netlify, Doppler, xAI Grok, Postman, OpenBao, Spacelift, Stackhero, Octopus, CockroachDB, LocalXpose, DuckDB/MotherDuck.
    - Plugin fixes: Argo CD, Akamai/Pipedream, Exercism, Sourcegraph, Terraform, OpenTofu, MySQL, Gitea, AWS.
    - Hugging Face plugin now uses `hf`: run `op plugin init hf` and drop the `huggingface-cli` alias.
    - LocalStack plugin uses `LOCALSTACK_AUTH_TOKEN`.
- **2.43.0** (2026-11-23 / 12-01)
    - `op environment` and `op environment secret` create/get/list/edit/delete are GA. Environments can be given by name or ID.
    - `op inject` now **warns on stderr** when a secret value could change the structure of the output. New `--strict` flag makes it error out and write nothing. New `--no-warning` flag and `OP_INJECT_NO_WARNING` turn the warning off.
    - `op environment` and `op run --environment` start faster on later runs, because the compiled SDK core is cached on disk.
    - Trust Log Bookmarks are stored by a unique ID instead of the account UUID.
    - **`op environment read` is deprecated and will be removed on January 20, 2027.** The releases page gives that date. The product_history notes for 2.43.0 omit the deprecation; it appears there only in 2.45.0-beta.01, with the replacement `op environment secret list --format=dotenv --reveal`.

Beta-only, not in stable yet:

- `--format dotenv` for Environment secrets (2.43.0-beta.02). The stable notes don't list it, so whether 2.43.0 stable has it is unverified.
- 2.45.0-beta.01: manage users in accounts with Automated Provisioning; SDK core loads in the background while you sign in; lower latency when the cache daemon is unavailable; `op connect token create` merges vault permissions from groups.

Release notes in range, checked for: telemetry/analytics/diagnostics (no match), SSH agent (no match), service accounts (no match), removed commands or flags (none), renamed settings (none), auth-flow changes (none), new macOS minimum (none).

## Findings

| #   | Finding                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Class                                           | Lands                                                                                                                                                                                                            | Source                                                                                                                                                                                                                    |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Bump 2.41.0 to 2.43.0. Nothing in the range breaks our contract or usage. 2.41.1 carries Go security fixes.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | nothing to do (plain bump)                      | dotfiles files                                                                                                                                                                                                   | product_history; releases page; cask commits above                                                                                                                                                                        |
| 2   | `op inject` stderr warning (2.43.0). Monolab's Varlock `@varlock/1password-plugin` 2.0.4 resolves app-auth secrets with `op inject -i <tmp>.tpl` (`dist/plugin.cjs` ~L2518-2530 runOpInject, L2555-2560 executeAppCliBatch). Its `spawnAsyncHelper` (L37-63) resolves stdout on exit 0 and reads stderr only on a non-zero exit. The docs say the warning goes to stderr and output is still written. Not breaking. `--strict` is opt-in and would not suit Varlock's unquoted `KEY={{ ref }}SEP` template.                                                                                                                                                        | nothing to do                                   | monolab                                                                                                                                                                                                          | https://www.1password.dev/cli/reference/commands/inject ; local `monolab/node_modules/.pnpm/@varlock+1password-plugin@2.0.4_varlock@1.21.0/.../dist/plugin.cjs`                                                           |
| 3   | `op environment read` is removed on **2027-01-20**. The removal is set by date, not by CLI version, so a server-side cutoff could bypass our pin (unconfirmed). Varlock plugin 2.0.4 and 2.0.5 call `op environment read` in `opLoadEnvironment`; 2.0.6 and 2.0.7 switched to `op run --environment`. Monolab pins 2.0.4 in the `pnpm-workspace.yaml` catalog (L109), but its two `.env.schema` files use only `op(op://…)`, not `opLoadEnvironment`, so it is unaffected today. No branch has ever used it: `git log --all -S opLoadEnvironment` and `-S 'op environment'` both come back empty. Before adopting Environments, bump the plugin to 2.0.6 or later. | nothing to do now / watch                       | monolab                                                                                                                                                                                                          | https://releases.1password.com/developers/cli/ ; https://unpkg.com/@varlock/1password-plugin@2.0.5/dist/plugin.cjs vs @2.0.6 ; https://github.com/dmno-dev/varlock/blob/main/packages/plugins/1password/src/cli-helper.ts |
| 4   | **Work Mac on macOS 27.** The app-integration docs have a troubleshooting entry (when it was added is unknown): on macOS 27 Golden Gate, `op` can return "No accounts configured for use with 1Password CLI" even with the integration on, because macOS blocks the terminal from 1Password app data. Fix: System Settings > Privacy & Security > Files & Folders > [Ghostty, and each other terminal/editor] > turn on "Data shared by 1Password", then restart the terminal. This is docs, not a CLI release, so it is version-independent. `print_op_guidance` and `docs/manual.html` don't mention it.                                                         | adopt (guidance text)                           | live host config (work Mac TCC toggle); dotfiles (`run_onchange_install-packages.sh.tmpl` print_op_guidance L127-132, `docs/manual.html` ~L2495-2511; optionally the 1password-cli-install guidance requirement) | https://www.1password.dev/cli/app-integration (section "If you see 'No accounts configured' on macOS 27 Golden Gate")                                                                                                     |
| 5   | Our op contract still matches the current docs: Settings > Developer > "Integrate with 1Password CLI", Touch ID (macOS) / "Unlock using system authentication" (Linux), check with `op vault list`. One new step before Settings: "Select your account or collection at the top of the sidebar". It is optional for our text.                                                                                                                                                                                                                                                                                                                                      | nothing to do                                   | dotfiles                                                                                                                                                                                                         | https://www.1password.dev/cli/app-integration                                                                                                                                                                             |
| 6   | `op update` still exists (`--directory`, `--channel stable                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | beta`). Keep the "never call `op update`" rule. | nothing to do                                                                                                                                                                                                    | dotfiles                                                                                                                                                                                                                  | https://www.1password.dev/cli/reference/commands/update |
| 7   | The docs moved to `www.1password.dev`. `https://developer.1password.com/docs/cli/get-started` and `/docs/cli` both redirect with a 200, so our links (install script L2744, README.md:55, manual.html ~L2485) still work. URL refresh is optional.                                                                                                                                                                                                                                                                                                                                                                                                                 | nothing to do                                   | dotfiles                                                                                                                                                                                                         | curl redirect check; https://www.1password.dev/cli/get-started                                                                                                                                                            |
| 8   | macOS minimum: the docs say Big Sur 11.0.0 or later, and the cask has no `depends_on macos`. Both hosts (15.8.3 Intel, 27.2.1 arm64) clear it.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | nothing to do                                   | —                                                                                                                                                                                                                | https://www.1password.dev/cli/get-started                                                                                                                                                                                 |
| 9   | Hugging Face plugin renamed to `hf`, LocalStack env var renamed, Sourcegraph Endpoint now required. These matter only to shell-plugin users, and we have none: no `~/.config/op/plugins.sh`, no plugin refs in `~/.zshrc` or the repo.                                                                                                                                                                                                                                                                                                                                                                                                                             | nothing to do                                   | —                                                                                                                                                                                                                | releases page 2.42.0                                                                                                                                                                                                      |
| 10  | Address-field fix in `op read/item get` (2.42.0). Raycast's 1Password extension (`~/.config/raycast/extensions/ba9ecf89-…`) calls `op read op://…` and `op item get --otp`. The fix only helps it.                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | nothing to do                                   | live host config                                                                                                                                                                                                 | releases page 2.42.0                                                                                                                                                                                                      |
| 11  | Trust Log Bookmarks re-keyed, Automated Provisioning (beta), `op connect token create` fix (beta), Linux image hardening. None of these touch our usage.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | nothing to do                                   | —                                                                                                                                                                                                                | product_history                                                                                                                                                                                                           |

## Contract check (openspec/specs/1password-cli-install, shell-secrets)

- Install as cask, frozen and pinned: the cask's install mechanics are unchanged (finding 1).
- Bump sites:
    - `.chezmoitemplates/brew-versions` L3.
    - `openspec/specs/1password-cli-install/spec.md` L12 and L34 (literal `2.41.0`). Change these through an OpenSpec change delta.
    - README.md:55 and docs/manual.html:2478.
    - Tests need no edit. The `1password-cli|2.41.0` and `|2.43.0` strings in `tests/brew-freeze.test.ts` and `tests/brew-sync-frozen.test.ts` are synthetic fixtures. The only test that reads the real `brew-versions` is `tests/terminal-notifier-diagnose.test.ts`, and it reads only the terminal-notifier row.
- `brew-upgrade-pinned` path and no `op update`: unaffected (finding 6).
- Guidance text: still accurate, with the macOS 27 gap (findings 4 and 5).
- No managed path under `~/.config/op`, and no tokens: unaffected. 2.43.0 adds an on-disk SDK-core cache; its location isn't documented, but the repo manages nothing there either way.
- shell-secrets (age-encrypted `secrets.zsh`): no interaction with op.

## Op usage found outside the cask

- dotfiles: only install, guidance and docs text. No `op read/run/inject/plugin/signin`, no `op://`, no `OP_*`.
- monolab: `apps/investlab/.env.schema` and `apps/investlab-api/.env.schema` use `@plugin(@varlock/1password-plugin)`, `@initOp(allowAppAuth=forEnv(development))`, and `op(op://monolab-dev/investlab/…)`. Desktop-app auth, dev only. See findings 2 and 3.
- DATF, knowledge, agentic-task: no op usage.
- `~/.zshrc`, `~/.ssh/config`, `~/.gitconfig`: no op references, no 1Password SSH agent, no `op-ssh-sign`. No `OP_*` variables set in the interactive shell.
- `~/.config/op`: holds op's own `config` and `op-daemon.sock`, managed by op, not the repo. Contents not recorded.
- Raycast 1Password extension: see finding 10.

## Candidates (unused today)

- **1Password Environments** (CRUD GA in 2.43.0; `op run --environment` already GA in the installed 2.41.0). Needs the Environments policy turned on in the admin console.
    - monolab: `opLoadEnvironment` instead of per-field `op()` refs (plugin 2.0.6 or later).
    - dotfiles: an alternative to the age `secrets.zsh` for API keys. Trade-off: it needs the app unlocked, while age works offline.
    - https://www.1password.dev/environments
- **Environments MCP server and mounted local `.env`**: agents (Claude Code) read secrets without a plaintext file. Lands in DATF or dotfiles. https://www.1password.dev/environments
- **`op inject --strict`**: worth using if we ever template config files from `op://` refs. https://www.1password.dev/cli/reference/commands/inject
- **New shell plugins**: npm/pnpm (1Password/shell-plugins#658), Netlify (1Password/shell-plugins#627), Doppler (1Password/shell-plugins#562), xAI Grok (1Password/shell-plugins#626), Postman (1Password/shell-plugins#448), Hugging Face `hf` (1Password/shell-plugins#573).
    - Contract tension: plugins need `op plugin init`, which writes `~/.config/op/plugins.sh`, sourced from zshrc. The repo may source it but must not manage it.
    - https://releases.1password.com/developers/cli/
- **Service accounts**: monolab's archived design (`openspec/changes/archive/2026-10-28-investlab-portfolio-instruments/design.md` L134) says a monolab-wide rollout and CI with a service-account token are tracked in beads. Varlock supports this with `@initOp(token=$OP_TOKEN)` (SDK) or `useCliWithServiceAccount=true` (`op` as the client, which would make the cask a CI/dev dependency of that path). Lands in monolab and agentic-task. Nothing in the range changes service accounts. Source: `@varlock/1password-plugin` README (local, 2.0.4) and https://github.com/dmno-dev/varlock/tree/main/packages/plugins/1password
- **SSH agent / `op-ssh-sign`**: unused (no IdentityAgent, no git SSH signing), and the range doesn't change it.
- **CLI activity log**: 1Password app > Developer > View CLI. Local and encrypted; turn it off with "Record and display activity". https://www.1password.dev/cli/app-integration

## Open uncertainty

- Work Mac (macOS 27.2.1) not checked: is `op vault list` working there, and is "Data shared by 1Password" on for Ghostty? See finding 4.
- Whether the 2027-01-20 removal of `op environment read` is client-only or server-side as well. It affects nothing we use today.
- Whether 2.43.0 stable has `--format dotenv`. It is in the beta notes only.
