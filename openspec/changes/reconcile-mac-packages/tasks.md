# Tasks

## 1. Install script

- [ ] 1.1 Add the guarded work entries to `BREW_TAPS`, `BREW_PACKAGES` and `BREW_CLI_CASKS` (D1, D3);
  check with `chezmoi execute-template` that the work render has them and the personal render does not
- [ ] 1.2 Add `act` to `BREW_PACKAGES` and to the non-macOS CLI-tools list; check both renders
- [ ] 1.3 Add `pkg_bin` arms: `elva-labs/elva/awsesh` → `awsesh`, `avivsinai/tap/bitbucket-cli` → `bkt`,
  `cocoapods` → `pod`, `commitizen` → `cz`; check by calling `pkg_bin` on each
- [ ] 1.4 `ALL_CASKS`: remove the `conductor` row and its guard, add
  `openusage|OpenUsage|AI|AI usage tracker` and the guarded
  `libreoffice|LibreOffice|Productivity|Office suite`; check the core counts (22, and 23 on work)
- [ ] 1.5 `MAS_APPS`: remove Perplexity, keep Mela; check the render
- [ ] 1.6 Add the work-only twg step after Group 1.5 (D4); check the work render has it and the
  personal render does not
- [ ] 1.7 Update the closing summary's tool lists for `act`, the work entries and `twg`

## 2. Tests

- [ ] 2.1 `tests/brew-freeze.test.ts`: render for personal and work, and assert in each render that
  packages and rows match one to one and that the rows are sorted (D2)
- [ ] 2.2 `tests/install-script.test.ts`: machine-type renders for the core cask counts, no
  `conductor`, Mela only, `BREW_TAPS`, `BREW_PACKAGES` (33 personal, 39 work), the new `pkg_bin` arms,
  a config without a machine type, and `bash -n` on the work render
- [ ] 2.3 Behaviour tests for the twg step with stubs, like the Greptile tests: skips when `twg` is
  on `PATH`, downloads nothing when declined, counts a failed install; `bun test` passes

## 3. Docs

- [ ] 3.1 Run the update-manual skill for `docs/manual.html`: brew packages per machine type,
  casks, Mac App Store apps, twg
- [ ] 3.2 Run the update-readme skill for `README.md`

## 4. Hosts and reference versions (R6 apply slot)

- [ ] 4.1 Wait for any running group apply and add the Beads dependency; check with `bd show`
- [ ] 4.2 On the work Mac through Rex and `zsh -ic`: `brew update`; read bkt's changelog from 0.32.1
  for removed flags; `brew upgrade` the six work formulae and three work casks; record
  `brew list --versions` and `brew list --cask --versions` for them
- [ ] 4.3 Write the nine guarded `BREW_VERSIONS` rows with those versions; `bun test` passes
- [ ] 4.4 On the Intel: confirm at least 13 GiB free with `df`, run `brew install act`, write its row
  with the installed version; `bun test` passes
- [ ] 4.5 On the Intel: `brew install --cask openusage` and launch it; if it does not run on x86_64,
  make it work-only in the script, tests and gui-app-install delta (D6)

## 5. Validate and open the PR

- [ ] 5.1 `openspec validate reconcile-mac-packages` passes (strict reports only the three long
  MODIFIED requirements), `bun test` and the linters pass
- [ ] 5.2 Open the PR

## Workflow follow-up

- After the merge: `chezmoi update` on both hosts. The work Mac pins the nine work entries and the
  Intel pins `act`, with no drift warning and no orphan-row error.
- Archive the change and close agentic-task-3x6d.2.
