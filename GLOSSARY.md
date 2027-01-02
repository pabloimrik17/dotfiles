# Dotfiles

Reproducible macOS/Linux workstation setup managed with chezmoi.

## Language

### Machines

**Machine type**:
The immutable role a Mac is given at `chezmoi init`: `personal` or `work`.
_Avoid_: machine role, profile, ámbito, scope

### Claude accounts

**Account**:
A Claude subscription identity enrolled in claude-swap under a native alias.
_Avoid_: login, profile, slot

**Active account**:
The account whose credential Claude Code uses globally right now.
_Avoid_: current login, default account

**Required account**:
An account the setup demands for the machine type; setup is incomplete without it.
_Avoid_: mandatory account, core account

**Work accounts**:
The required accounts of the employer's organization, `work` and `work2`. Their quota belongs first to the work Mac.
_Avoid_: company accounts, work pool

**Personal accounts**:
The accounts outside the employer's organization, `personal` and `personal2`. The counterpart of the **Work accounts**.
_Avoid_: own accounts, private accounts, Pro accounts

**Optional account**:
An enrolled account the setup never demands; it may be unusable for months without making setup incomplete. `personal2` is the only one.
_Avoid_: secondary account, extra account, seasonal account

**Rotation**:
The accounts autoswitch may choose as a target.
_Avoid_: pool, eligible set

**Rotation policy**:
The strategy, priority tiers and switch lines one machine type applies to its rotation. Each machine type has its own.
_Avoid_: policy (alone), autoswitch config, account policy

**Held out of rotation**:
Enrolled, but excluded from rotation until re-enabled.
_Avoid_: paused, deactivated, removed

**Priority tier**:
An account's rank for autoswitch; the engine uses the highest tier that is below its switch lines.
_Avoid_: priority order, rank

**Wall**:
The state where the active account is exhausted and no other account is below its switch lines, so Claude Code on that Mac stops.
_Avoid_: blocked, outage

**Reserve**:
The part of an account's quota kept for a consumer other than Claude Code on the personal Mac: the work Mac for the work accounts, the Claude app for `personal`.
_Avoid_: buffer, margin

**Surplus**:
The part of the work accounts' weekly quota the work Mac will not need before each account's weekly reset; the only part the personal Mac should spend.
_Avoid_: leftover, spare quota

**Switch line**:
The utilization at which autoswitch leaves the active account and above which no account is a proactive target. Each account has one line per machine type, applied to both its 5-hour and 7-day windows.
_Avoid_: threshold (alone), limit

### Claude Code sessions

**Auto-compact window**:
The conversation size at which Claude Code summarises a session to free context. Distinct from the model's maximum context, which it never exceeds.
_Avoid_: compact limit, compaction level, context window

### Homebrew packages

**Frozen package**:
A brew package the repo declares with a reference version. Every host pins it where it is installed; a newer upstream version is reported, never installed on its own.
_Avoid_: pinned package (alone), locked package

**Reference version**:
The version declared for a frozen package, verified on its reference host.
_Avoid_: target version, pinned version

**Candidate version**:
The upstream version of a frozen package that a review reads and an upgrade installs. It becomes the reference version once verified on the reference host.
_Avoid_: target version, new version

**Reference host**:
The Mac whose installed version a reference version records: the Intel personal Mac, or the work Mac for a package declared only for the work machine type.
_Avoid_: main machine, primary host

**Drift**:
The difference between a frozen package's reference version and the version a host has installed. Reported; only a sync corrects it, for a behind package, with consent.
_Avoid_: mismatch, skew

**Behind**:
Said of a frozen package whose installed version is older than its reference version, revision included.
_Avoid_: outdated (brew's word for a newer upstream version), stale, lagging

**Sync**:
Upgrading every behind frozen package on one host, with the person's consent. Brew installs the current version, so a sync can overshoot the reference version.
_Avoid_: catch-up, enforce, update

**Held package**:
A brew package the repo blocks from being installed or advanced, because the version brew would install is wrong for this repo. It carries a reason and an exit condition.
_Avoid_: pin (alone), frozen package, blocked package

**Undeclared package**:
A brew package installed on request on a host that the repo does not declare.
_Avoid_: unpinned package, manual install

**Shadowed package**:
A declared package whose command resolves to a binary brew does not own, so the freeze neither pins nor reports the version that runs.
_Avoid_: masked package, foreign install

**Transitive formula**:
A formula installed only because another package depends on it.
_Avoid_: dependency (alone), library

### Encryption

**Identity**:
The secret key that decrypts the repo's encrypted files. One for every Mac: each Mac keeps a copy, the password manager keeps the backup, and the repo never holds it.
_Avoid_: private key, key pair, per-host key

**Recipient**:
The public counterpart of the identity, committed in the repo. Every encrypted file is encrypted to it.
_Avoid_: public key (alone)

**Classic identity**:
An age X25519 **Identity** (`AGE-SECRET-KEY-1…`, **Recipient** `age1…`), as opposed to the post-quantum one (`AGE-SECRET-KEY-PQ-1…`, **Recipient** `age1pq1…`). A future quantum computer could read what was encrypted to it, ciphertext already in the public history included.
_Avoid_: legacy key, old key

### Tooling

**CVE gate**:
The check that fails a change when its lockfile resolves a package with a known advisory of blocking severity; below that severity it only reports.
_Avoid_: audit, vulnerability scan

**Accepted advisory**:
An advisory the CVE gate ignores until a review date, recorded with a reason and an owner.
_Avoid_: whitelist, suppression, exception

**Release-age exclusion**:
One exact package version allowed to install before it reaches the minimum release age, because it fixes an actively exploited critical vulnerability or that fix needs it to install.
_Avoid_: age exclusion (alone), which reads as the encryption tool; exception, bypass

**Secret scan**:
The check that fails a change when the change, or the history it builds on, adds text matching a credential pattern.
_Avoid_: leak check, gitleaks

**False positive**:
A Secret scan match that is not a credential, recorded with a reason so the Secret scan skips it. A real credential is never one: it is revoked and becomes a Revoked secret.
_Avoid_: whitelist, allowlist, ignored leak, exception

**Revoked secret**:
A real credential that stays in history after it was revoked, recorded with its revocation date so the Secret scan skips that one occurrence; the same credential added again fails the Secret scan.
_Avoid_: False positive, ignored leak

**Workflow lint**:
The check that fails a change when a CI workflow would not run as written: invalid syntax, a wrong expression or action input, or a shell mistake in one of its steps.
_Avoid_: actionlint, workflow validation

**Workflow audit**:
The check that fails a change when a CI workflow could be abused: permissions broader than its jobs need, untrusted input reaching a command, credentials left where later steps can read them, or an action not pinned to an exact commit.
_Avoid_: zizmor, workflow scan, workflow security scan

**Accepted finding**:
A Workflow lint or Workflow audit finding left in place on purpose, recorded with the reason it stays. Unlike an Accepted advisory, it has no review date.
_Avoid_: False positive, which belongs to the Secret scan; suppression, whitelist, exception

### Mobile apps

**Device controller**:
The tool through which an agent operates an app on a simulator, emulator or device: it taps, types and reads the screen.
_Avoid_: driver, device tool

**Device lease**:
One agent's exclusive hold on a simulator, emulator or device until it releases it, so parallel agents never share one.
_Avoid_: lock, reservation

### Knowledge

**Knowledge base**:
The single vault of notes a person reads about tools and projects, written by the user or by an agent when asked.
_Avoid_: vault (alone), wiki, second brain

**Run knowledge**:
The part of the knowledge base the update commands write after a deep update run: one note per run, one hub per package. Script-owned; never edited by hand.
_Avoid_: update notes, changelog cache

**Scope**:
The area a knowledge-base note belongs to: `personal`, `work` or `common`. Independent of the machine type it was written on.
_Avoid_: context, area, machine type

**Agent memory**:
Facts and rules kept to steer an agent's behaviour, outside the knowledge base. If the reader is an agent being told how to act, it is agent memory, not knowledge.
_Avoid_: knowledge, notes

### Agent skills

**Flat name**:
A skill's name without a plugin prefix: `code-review`, not `code-review:code-review`. Each agent has one owner per flat name.
_Avoid_: bare name, global name

**Shadowing**:
A user skill taking the flat name of a built-in command, so the slash command runs the skill and the built-in can no longer be reached by name.
_Avoid_: override, conflict

**Skill channel**:
The way an agent receives a skill: a plugin, skills.sh or `gh skill`. The channel is set per skill and agent: Matt Pocock's skills and TypeSafe, for example, reach Claude Code as plugins and OpenCode, Junie and Codex through skills.sh.
_Avoid_: source, install method
