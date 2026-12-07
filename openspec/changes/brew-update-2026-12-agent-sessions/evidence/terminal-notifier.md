# terminal-notifier 2.0.0 -> 3.1.0 — fact sheet

Sources (all read on 2026-12-06):

- julienXX/terminal-notifier tag 3.1.0 = commit ac959e57d0 ; 3.0.0 = bd5dea0021 ; 2.0.0 = 2a58126d83.
  Shallow clones in /private/tmp/claude-501/s/699181641536/scratchpad/src/tn-{3.1.0,3.0.0,2.0.0}.
  "AD.m" below = `Terminal Notifier/AppDelegate.m` at 3.1.0 (1118 lines; the whole CLI is this one file + main.m).
- Homebrew/homebrew-core Formula/t/terminal-notifier.rb at HEAD (last commit e2473a9c82, 2026-11-27) + commit history via gh api.
- Local Homebrew 7.0.19 source (/usr/local/Homebrew, b8443ca595) for Xcode detection.
- Upstream issues/PRs actually read: #300, #322, #327, #328, #329, #330, #331.
- Local machine (read-only): macOS 15.8.3 x86_64, xcode-select -p = /Library/Developer/CommandLineTools,
  /Applications/Xcode.app 26.3 present, terminal-notifier 2.0.0 poured from bottle, pinned.
  Nothing was installed, built or executed from the clones. No notification was sent. Anything about macOS runtime
  behaviour that the source only delegates to the OS is marked NOT VERIFIED.

## 0. Things that change a decision

1. No x86_64 bottle. Formula HEAD bottle block lists only arm64_golden_gate, arm64_tahoe, arm64_sequoia, arm64_sonoma.
   The first 3.1.0 bottle set had an Intel `sonoma` bottle; it was removed in homebrew-core fdedf9154e (2026-09-01).
   `brew info --json=v2` on this machine reports `bottle: {}` and `pinned: true`. So 3.1.0 here = source build.
2. Source build via the formula needs full Xcode AND an xcode-select switch. Formula: `depends_on xcode: :build`,
   install = `xcodebuild -arch <cpu> -project "Terminal Notifier.xcodeproj" -target terminal-notifier SYMROOT=build -verbose MACOSX_DEPLOYMENT_TARGET=<os>`.
    - The requirement itself is satisfied: Xcode.installed? = !prefix.nil? and prefix falls back to /Applications/Xcode.app
      when the active dir is the CLT (Library/Homebrew/os/mac/xcode.rb:12, 92-104, 112-126; requirements/xcode_requirement.rb:28-33).
    - But Formula#xcodebuild is just `system("xcodebuild", ...)` (formula.rb:4036-4044); there is no xcodebuild shim in
      shims/mac/super/bin, and superenv only sets HOMEBREW_DEVELOPER_DIR (extend/os/mac/extend/ENV/super.rb:110), which only the
      xcrun shim reads. Locally `xcodebuild -version` fails: "tool 'xcodebuild' requires Xcode, but active developer directory
      '/Library/Developer/CommandLineTools' is a command line tools instance"; with DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer
      it answers "Xcode 26.3". Conclusion (from source, not run): `brew upgrade terminal-notifier` fails at xcodebuild unless
      `sudo xcode-select -s /Applications/Xcode.app` is done first. Whether a user-exported DEVELOPER_DIR survives brew's
      env filtering: NOT VERIFIED.
    - Upstream itself builds with CLT only (`make app`: Makefile:3, 59-78; README:564-565), but the formula does not use it.
3. First run can hang a hook indefinitely. If authorization is NotDetermined, AD.m:621-640 calls requestAuthorization and sets
   awaitingAuthorization=YES; the 10 s watchdog re-arms itself forever while that flag is set (AD.m:359-366). The process
   exits only when macOS calls the completion handler. Each hook call in that window is another waiting process.
4. Permission carry-over from 2.0.0 is NOT VERIFIED and evidence points against relying on it. Bundle id is unchanged
   (fr.julienxx.oss.terminal-notifier: 2.0.0 Info.plist:12, 3.1.0 Info.plist:12, pbxproj:244/260, formula test asserts it),
   but the installed 2.0.0 app is unsigned (`codesign -dvvv`: "code object is not signed at all"), 3.1.0 is ad-hoc signed
   (pbxproj:240-241, 256-257 CODE_SIGN_IDENTITY "-"), the bundle path changes (Cellar/2.0.0 -> Cellar/3.1.0; local
   ~/Library/Preferences/com.apple.ncprefs.plist entry is keyed on bundle-id + path /usr/local/Cellar/terminal-notifier/2.0.0/terminal-notifier.app,
   auth=7, no "req" field), and the API changes from NSUserNotification to UNUserNotificationCenter. Issue #328 reporter
   upgraded 2.0.0->3.0.0 and -diagnose said "authorization not requested yet" (that build also had the broken signature,
   so it is not a clean datapoint). #330 (3.1.0, Homebrew): CLI run gave "Notifications are not allowed for this application"
   until the app was launched once with `open -n <Cellar>/terminal-notifier.app --args -message ...` and approved.
   #328 comments: a macOS update reset permission again (forthrin 2026-09-12); `tccutil reset UserNotification <id>` fails for
   Homebrew installs (README:517-519: tccutil needs the app in /Applications or ~/Applications).
5. Sound may not play at all. Open issue #300, comment by epeicher 2026-10-29: on 3.1.0 / macOS 27.2, -diagnose says
   "sounds enabled / No problems found" but `-sound default`, Glass, Ping, Submarine, Hero, Funk are all silent while banners show.
   On macOS 15.x: NOT VERIFIED (PR #322 author reports sound working on 15.5 with a similar implementation, unmerged PR).
6. Failures are silent for us. All diagnostics go to stderr (AD.m:25-32) which the AoE caller discards; exit codes 3/4/5 are
   the only signal.

## 1. Authorization flow (AD.m:602-644, 350-372)

Every delivery goes through withAuthorization: (AD.m:652 -> 602).

| State                                                                     | What the code does                                                                    | Exit                                                                            | Evidence                                       |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- | ---------------------------------------------- |
| Authorized / Provisional                                                  | dispatches the delivery block, addNotificationRequest, exit in its completion handler | 0                                                                               | AD.m:608-611, 772-815                          |
| Denied                                                                    | prints "Notifications are turned off..." + tccutil hint to stderr, exits at once      | 3                                                                               | AD.m:613-619                                   |
| NotDetermined                                                             | requestAuthorizationWithOptions:(Alert                                                | Sound); awaitingAuthorization=YES; watchdog stands down until the handler fires | waits; then 0 path if granted                  | AD.m:621-640 |
| NotDetermined, handler returns error                                      | "Could not request notification permission: ..."                                      | 3                                                                               | AD.m:629-632 (this is the #328 / #330 symptom) |
| NotDetermined, user declines                                              | "Permission to send notifications was declined."                                      | 3                                                                               | AD.m:633-637                                   |
| addNotificationRequest error UNErrorCodeNotificationsNotAllowed           | "Failed to deliver... Run with -diagnose"                                             | 3                                                                               | AD.m:773-779                                   |
| any other addNotificationRequest error                                    | "Failed to deliver notification: ..."                                                 | 5                                                                               | AD.m:780                                       |
| notification service never answers (no GUI session, SSH, launchd as root) | watchdog: "Timed out after 10 seconds waiting for the notification service."          | 4                                                                               | AD.m:12, 359-372                               |

- Timeout: 10 s watchdog (TNTimeoutSeconds, AD.m:12), armed in applicationWillFinishLaunching (AD.m:350-356). It is skipped
  (re-armed) while awaitingAuthorization or awaitingResponse is set (AD.m:363-366). So: bounded at 10 s in every state
  except "permission prompt pending" and "-action/-reply without -timeout".
- When the completion handler of requestAuthorization fires if the prompt banner is ignored or slides into Notification
  Center: NOT VERIFIED (OS behaviour; not in source).
- From tmux / a background process: nothing in the source distinguishes it. main.m:7-10 starts NSApplication; the process needs
  a window-server/GUI session (the formula test comment says "Running the binary initialises NSApplication, which aborts
  without a window server", homebrew-core 58bff19b74). A tmux server started from a logged-in GUI terminal is in the user's GUI
  session; 2.0.0 already works that way for us. Behaviour of 3.1.0 from our tmux: NOT VERIFIED (not allowed to run tmux or the binary).
- stdin: with -message present stdin is never read (AD.m:415 condition requires message == nil), so a hook with an open pipe
  on stdin does not block.
- Signing in Homebrew: project signs ad-hoc itself (pbxproj:240-241, 256-257). The 3.0.0 formula passed CODE_SIGN_IDENTITY=
  which left a non-verifying signature (#328); fixed in homebrew-core 1e58d926ab (2026-08-24, revision 1, "do not disable code
  signing"). Formula test now runs `codesign --verify --strict` and asserts the identifier. Not notarized (README:49-58, #327);
  Homebrew installs are not quarantined so that does not bite.
- Ad-hoc signature = identity tied to the build's cdhash; a local source build differs from any other build. Whether macOS
  re-asks permission after every rebuild/upgrade: NOT VERIFIED (shajz in #328 states a granted authorization did not survive
  a re-sign).

## 2. -sound NAME (AD.m:660-664)

`content.sound = [sound isEqualToString:@"default"] ? [UNNotificationSound defaultSound] : [UNNotificationSound soundNamed:sound];`

- The name is passed verbatim: "Glass", no extension appended, no existence check, no lookup in /System/Library/Sounds by the tool.
- Apple's header for soundNamed: (MacOSX26.2.sdk UserNotifications/UNNotificationSound.h:29-30) documents lookup in the app
  container's Library/Sounds, an app-group container, then the app bundle. It does not mention /System/Library/Sounds.
  The 3.1.0 bundle ships no sound files (Makefile:63-73 copies only Terminal.icns and en.lproj).
- README:189-199 says names come from /System/Library/Sounds and "A name that does not match a file is ignored and the
  notification is delivered with the default sound" (changed from "silently" in upstream fd3236cd65, 2026-08-23).
  /System/Library/Sounds/Glass.aiff and Basso.aiff exist on this machine.
- Do Glass and Basso actually play on macOS 15.8.3? NOT VERIFIED. tests/doctor.sh:399-405 treats it as a human-only check.
  Counter-evidence: #300 comment 2026-10-29 (3.1.0, macOS 27.2: no sound for default or any named sound).
- Unknown name: no error, no non-zero exit from the tool (no validation in AD.m). Audible result per README = default sound; NOT VERIFIED.
- Sound also requires soundSetting enabled for the app (-diagnose prints it, AD.m:292, 321-323) and the foreground presentation
  delegate requests Sound (AD.m:1094-1108).
- 2.0.0 for comparison: `userNotification.soundName = sound` (2.0.0 AppDelegate.m:257-258, NSUserNotification).

## 3. -group and waiting (AD.m:666-667, 759-815)

- identifier = groupID (or a fresh UUID when no group) (AD.m:760). With a group: removeDeliveredNotificationsWithIdentifiers
    - removePendingNotificationRequestsWithIdentifiers for that identifier (AD.m:762-765), both fire-and-forget (no completion
      handler, no wait), then addNotificationRequest with the same identifier (AD.m:767-772). Also sets content.threadIdentifier
      = groupID (AD.m:667) and userInfo.groupID (AD.m:753).
- Result: one notification per group, newest wins (README:218-221; doctor.sh:204-210 asserts count 1 and newest message).
  Our "aoe-$AOE_SESSION_ID" keeps one notification per session; different sessions do not replace each other.
- No blocking: nothing waits for the removal; no lock; a second call does not wait for the first.
- Without -action/-reply the process exits 0 inside the addNotificationRequest completion handler (AD.m:782, 814): it waits
  for the request to be accepted by the notification service, not for display or a click. README:314: -timeout "Has no effect
  on any other mode which all return immediately".
- Difference from 2.0.0: 2.0.0 scanned delivered notifications by userInfo groupID and printed "* Removing previously sent
  notification..." on stdout (2.0.0 AppDelegate.m:241, 270-276); 3.1.0's -group path prints nothing.
- Worst case for a hook: 10 s then exit 4 (service unreachable); unbounded while a first-run permission prompt is pending
  (section 1). Normal case latency: NOT MEASURED.
- Click on one of our notifications: macOS relaunches the bundle with no arguments (AD.m:21-23, 575-576, 583-591);
  the handler removes the notification and exits 0 (AD.m:1005-1036). Since this change our hooks pass
  `-activate com.mitchellh.ghostty` (design decision 11), so the click also brings Ghostty forward; it does not select the
  session's tab or pane. Without `-activate`, `-execute` or `-open` nothing else happens.

## 4. Options we and bgnotify pass

Our three hooks (dot_config/private_agent-of-empires/modify_private_config.toml): -title, -message, -sound, -group, -activate.

| Option                                                                                                                                                                                                                      | 3.1.0                                                                                                  | Evidence                   |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | -------------------------- |
| -title "aoe: ..."                                                                                                                                                                                                           | supported, default "Terminal"                                                                          | AD.m:402, 656              |
| -message "needs input" / "done" / "errored"                                                                                                                                                                                 | supported; a value NSUserDefaults cannot parse (leading [ ( { or quote) exits 2 — ours are plain words | AD.m:398, 406-411          |
| -sound Glass / Basso                                                                                                                                                                                                        | accepted; audibility not verified (section 2)                                                          | AD.m:401, 660-664          |
| -group "aoe-$AOE_SESSION_ID"                                                                                                                                                                                                | supported, replace semantics                                                                           | AD.m:447, 666-667, 759-765 |
| The comment at modify_private_config.toml:86-88 ("in 3.x the absence of a group is what makes them accumulate") matches AD.m:759-760 and the release note "Notifications sent without -group no longer replace each other". |

oh-my-zsh bgnotify (~/.oh-my-zsh/plugins/bgnotify/bgnotify.plugin.zsh:33-39):

- TERM_PROGRAM == iTerm.app -> term_id=com.googlecode.iterm2; == Apple_Terminal -> term_id=com.apple.terminal (lines 35-36).
- no term_id (any other terminal, incl. Ghostty, and tmux where TERM_PROGRAM=tmux): `terminal-notifier -message "$2" -title "$1" >/dev/null` (line 38). Fully supported.
- with term_id: adds `-activate "$term_id" -sender "$term_id"` (line 39). -activate is supported (AD.m:446, 1039-1064).
  -sender is accepted but ignored and prints a 3-line "[!] -sender is no longer supported" warning to stderr (AD.m:429-433);
  bgnotify only redirects stdout, so in iTerm/Apple Terminal that warning would print into the shell on every notification,
  and the notification icon/sender is terminal-notifier's, not the terminal's.
- $2 is the command line that just ran. If it starts with [ ( { or a quote, 3.1.0 exits 2 with a 3-line stderr message
  (AD.m:406-411) instead of notifying. 2.0.0 behaviour for that case: not checked.
- bgnotify runs only in interactive, non-SSH shells and only when the window id changed (lines 5, 65, 74).
- Is the plugin enabled here: grep result:
  /Users/etherless/WebstormProjects/dotfiles-worktrees/feature-agentic-task-3x6d.12-brew-update-2026-12-agent-sessions/dot_zshrc.tmpl:49: bgnotify
  49: bgnotify
  a2995014 Mon Dec 31 11:18:24 2018 -0800

## 5. Exit codes (AD.m:4-10; README:526-536)

| Code                                                                        | Constant             | Meaning                                                                                          | Where                                            |
| --------------------------------------------------------------------------- | -------------------- | ------------------------------------------------------------------------------------------------ | ------------------------------------------------ |
| 0                                                                           | TNExitSuccess        | delivered / listed / removed / click handled / interactive answer printed                        | AD.m:814, 932, 559, 1036, 974-997                |
| 1                                                                           | TNExitUsage          | no -message, -remove or -list                                                                    | AD.m:424-427, 577-579, 588-589                   |
| 2                                                                           | TNExitBadArgument    | unreadable -message, bad -open URL, bad -timeout/-in/-at, -in with -at, scheduled -action/-reply | AD.m:410, 458, 490, 503, 509, 518, 528, 537, 546 |
| 3                                                                           | TNExitNotAuthorized  | denied, declined, request error, NotificationsNotAllowed; also -diagnose when not authorized     | AD.m:618, 631, 636, 778, 343-345                 |
| 4                                                                           | TNExitTimeout        | 10 s watchdog: notification service unreachable                                                  | AD.m:367-370                                     |
| 5                                                                           | TNExitDeliveryFailed | addNotificationRequest failed for another reason; click action failed                            | AD.m:780, 1036                                   |
| 6                                                                           | TNExitNoResponse     | -timeout expired on -action/-reply; SIGINT/TERM/HUP while waiting                                | AD.m:800, 952                                    |
| 2.0.0 used only 0 and 1 (2.0.0 AppDelegate.m exit() calls; README:634-637). |

## 6. Build on this Intel Mac

See section 0 items 1-2. Summary: no x86_64 bottle (sequoia or sonoma); formula requires Xcode.app (present, 26.3) and
calls xcodebuild, which fails while xcode-select points at the CLT. `-arch Hardware::CPU.arch` gives an x86_64-only binary.
MACOSX_DEPLOYMENT_TARGET is set to the host OS. `deny_network_access!` (e2473a9c82) is fine for this build (no downloads).
Upstream's CLT-only `make app` (clang, universal, `codesign --force --sign -`, Makefile:64-76) exists but would be an
install outside Homebrew, into /Applications by default (Makefile:31, 80-87).
Xcode 26.3 building this project on macOS 15.8.3: NOT VERIFIED (not run).

## 7. New options, for someone supervising a fleet

| Option                                                                                                                                    | What it gives                                                                                                                        | Risk                                                                                                                                                                                                                                                      | Evidence                                  |
| ----------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| -activate BUNDLE_ID                                                                                                                       | click the notification -> terminal app comes to front (not the specific session/tab)                                                 | none for the hook: stored in userInfo, process still exits at once. Also existed in 2.0.0                                                                                                                                                                 | AD.m:446, 752, 1032, 1039-1064            |
| -execute CMD                                                                                                                              | click -> run a shell command, e.g. one that switches to that session                                                                 | runs via /bin/sh -c in the relaunched app's environment (small PATH, no dotfiles; use absolute paths); output only in the system log; hook itself does not wait. Also in 2.0.0                                                                            | AD.m:448, 1033, 1066-1090; README:251-261 |
| -open URL                                                                                                                                 | click -> open a URL / deeplink                                                                                                       | needs a scheme or exit 2; hook does not wait                                                                                                                                                                                                              | AD.m:451-459, 1034                        |
| -action TITLES                                                                                                                            | buttons on the notification, answer printed on stdout                                                                                | process stays alive until answered: waits forever without -timeout (AD.m:782-804; README:439-440). With several concurrent waiting processes the answer goes to the wrong process (#329, closed unfixed) — disqualifying for one-notification-per-session | AD.m:466-475, 669-702                     |
| -reply [PROMPT]                                                                                                                           | text field, typed text on stdout                                                                                                     | same as -action, same #329 fault                                                                                                                                                                                                                          | AD.m:478-484, 677-685                     |
| -timeout SECONDS                                                                                                                          | bounds the -action/-reply wait, prints @TIMEOUT, exit 6, withdraws the notification                                                  | only meaningful with -action/-reply; must be > 0 or exit 2                                                                                                                                                                                                | AD.m:486-493, 787-802                     |
| -in DURATION / -at TIME                                                                                                                   | delayed notification held by macOS (e.g. "still waiting after 10m" reminder), cancellable by posting to or -remove of the same group | process exits at once; a later post to the same group cancels the pending one (AD.m:764), which is what we would want; cannot be combined with -action/-reply. New in 3.1.0                                                                               | AD.m:495-551, 808-812; README:316-367     |
| -diagnose                                                                                                                                 | one command to see authorization, alert style, sounds, Scheduled Summary, NotificationCenter running; exit 3 when not authorized     | none (read-only); a good post-upgrade check and health probe since hooks discard stderr                                                                                                                                                                   | AD.m:265-348, 388-391                     |
| -list ALL / PENDING, -remove ID                                                                                                           | inspect or clear a session's notification (e.g. on session close)                                                                    | -remove prints to stderr only                                                                                                                                                                                                                             | AD.m:819-934                              |
| Removed/neutered: -sender, -appIcon (warn + ignore, AD.m:429-438), -ignoreDnD (accepted, sets time-sensitive level which                  |
| needs an entitlement the build lacks: AD.m:462-464, 704-708; README:407-411). We use none of them; bgnotify uses -sender in two branches. |

## Version probe

`terminal-notifier -version` prints `terminal-notifier X.Y.Z.` and exits 0 on both 2.0.0 and 3.1.0,
before any authorization or stdin code (2.0.0 AppDelegate.m:107-112, 126-129; 3.1.0 AppDelegate.m:258-263,
377-380). 2.0.0 has no `-diagnose`: with stdin not a tty it reads stdin as the message and posts it.
Confirmed on the Intel Mac after the upgrade (2026-12-06): `-version` prints `terminal-notifier 3.1.0.`,
and `-diagnose` exits 3 with "authorization not requested yet".

## Not verified (explicit list)

- Whether the existing 2.0.0 permission carries over to 3.1.0 on this machine.
- Whether Glass/Basso (or any sound) are audible on macOS 15.8.3 with 3.1.0.
- Behaviour of requestAuthorization's completion handler when the prompt is ignored; hence the real duration of the first-run hang.
- 3.1.0 run from inside our tmux/AoE background process.
- That the formula's xcodebuild succeeds with Xcode 26.3 on macOS 15.8.3 after an xcode-select switch.
- Whether a rebuilt ad-hoc-signed app keeps its permission across upgrades.
