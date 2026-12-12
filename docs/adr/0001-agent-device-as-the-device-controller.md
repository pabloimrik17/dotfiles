# agent-device is the only Device controller dotfiles installs

Coding agents need to operate mobile apps on a simulator or emulator: for QA evidence, debugging and profiling. agent-device (Callstack, MIT) is the default **Device controller**. It covers taps, screen reads, screenshots, recordings, logs, React DevTools and CPU profiling, and record and replay. It has no proprietary binaries, and Expo's `eas-simulator` skill uses it by default. E2E flows kept in a repo are written in Maestro, which belongs to each project, not to dotfiles. The Maestro MCP only helps an agent write those flows.

## Considered options

- **Argent (Software Mansion):** a larger feature set: visual regression against baselines, full network inspection and throttling, profiling of hangs and launch time. It was rejected as a default because its telemetry is on by default and its simulator-server, ax-service and native-devtools binaries are proprietary. It is trialled only for those gaps, with telemetry off, without a dotfiles install. A positive trial earns its own install task.
- **agent-sim:** runs Apple's iOS simulator runtime on Linux. Apple's license terms restrict that runtime to Apple hardware for every **Machine type**, and every host here is a Mac. Deferred, not adopted.

## Consequences

- Dotfiles installs agent-device on both machine types, through agentic-task-nona. Any other Device controller needs a new ADR that supersedes this one.
- **Device lease** tools (simlock) are orthogonal and are judged on their own. agent-device's own device claims already cover part of that need.
