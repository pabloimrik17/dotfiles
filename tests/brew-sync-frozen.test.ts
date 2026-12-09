import { afterEach, describe, expect, setDefaultTimeout, test } from "bun:test";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { installerTemplate, renderTemplate } from "./support/render-template";

const repositoryRoot = path.resolve(import.meta.dir, "..");
const helperTemplate = path.join(
    repositoryRoot,
    "dot_local",
    "bin",
    "executable_brew-sync-frozen.tmpl",
);
const helperBlock = readFileSync(helperTemplate, "utf8").match(
    /# BEGIN BREW_SYNC_FROZEN_HELPERS\n([\s\S]*?)# END BREW_SYNC_FROZEN_HELPERS/,
)?.[1];
if (!helperBlock) throw new Error("Missing brew-sync-frozen helpers");

setDefaultTimeout(30_000);

const temporaryDirectories: string[] = [];

afterEach(() => {
    for (const directory of temporaryDirectories.splice(0)) {
        rmSync(directory, { recursive: true, force: true });
    }
});

function temporaryDirectory(prefix: string): string {
    const directory = mkdtempSync(path.join(tmpdir(), prefix));
    temporaryDirectories.push(directory);
    return directory;
}

function writeExecutable(file: string, source: string): void {
    writeFileSync(file, source);
    chmodSync(file, 0o755);
}

function shellQuote(value: string): string {
    return `'${value.replaceAll("'", `'\\''`)}'`;
}

function shellArray(values: string[]): string {
    return `(${values.map(shellQuote).join(" ")})`;
}

// installed rows: kind|name|version|source, where source is the name brew
// resolves for `brew list --formula <qualified name>`.
const brewStub = `#!/bin/bash
printf '%s|%s\\n' "\${XDG_CONFIG_HOME-unset}" "$*" >> "$BREW_STATE/log"
printf '%s\\n' "\${HOMEBREW_NO_AUTO_UPDATE-unset}" >> "$BREW_STATE/auto-update"
state="$BREW_STATE"
command="$1"
shift
case "$command" in
    --prefix) echo /usr/local ;;
    list)
        case "$1" in
            --pinned) cat "$state/pinned" ;;
            --formula | --cask)
                kind="\${1#--}"
                if [ "$2" = --versions ]; then
                    awk -F '|' -v kind="$kind" -v name="$3" '$1 == kind && (name == "" || $2 == name) { print $2, $3 }' "$state/installed"
                else
                    awk -F '|' -v kind="$kind" -v name="$2" '$1 == kind && ($2 == name || $4 == name) { found = 1 } END { exit !found }' "$state/installed"
                fi
                ;;
            *) exit 2 ;;
        esac
        ;;
    outdated) cat "$state/outdated-\${1#--}" 2>/dev/null ;;
    deps)
        [ -z "$FAIL_DEPS" ] || exit 1
        cat "$state/deps"
        ;;
    unpin)
        [ "$2" != "$FAIL_UNPIN" ] || exit 1
        awk -v name="$2" '$1 != name' "$state/pinned" > "$state/pinned.tmp"
        mv "$state/pinned.tmp" "$state/pinned"
        ;;
    upgrade)
        [ -z "$INTERRUPT" ] || /bin/sh -c 'kill -INT 0; sleep 1'
        name="\${2##*/}"
        [ "$name" != "$FAIL_UPGRADE" ] || exit 1
        target="$(awk -F '|' -v name="$name" '$1 == name { print $2 }' "$state/upgrades")"
        [ -n "$target" ] || exit 0
        awk -F '|' -v OFS='|' -v name="$name" -v version="$target" '$2 == name { $3 = version } { print }' "$state/installed" > "$state/installed.tmp"
        mv "$state/installed.tmp" "$state/installed"
        ;;
    pin)
        version="$(awk -F '|' -v name="$2" '$2 == name { print $3; exit }' "$state/installed")"
        [ -n "$version" ] || exit 1
        printf '%s %s\\n' "$2" "$version" >> "$state/pinned"
        ;;
    *) exit 2 ;;
esac
`;

// Each call reads the next free-space value; the last one repeats.
const dfStub = `#!/bin/bash
values="$BREW_STATE/df"
available="$(head -n 1 "$values")"
if [ "$(wc -l < "$values")" -gt 1 ]; then
    tail -n +2 "$values" > "$values.tmp"
    mv "$values.tmp" "$values"
fi
printf 'Filesystem 1024-blocks Used Available Capacity Mounted on\\n'
printf '/dev/disk1s1 244810132 205488176 %s 91%% /System/Volumes/Data\\n' "$available"
`;

const unameStub = `#!/bin/bash
echo "$FAKE_ARCH"
`;

const GiB = 1024 * 1024;

type Fixture = {
    versions?: string[];
    holds?: string[];
    holdRecord?: string[];
    installed?: string[];
    pinned?: string[];
    upgrades?: string[];
    deps?: string[];
    outdatedFormula?: string[];
    outdatedCask?: string[];
    arch?: "arm64" | "x86_64";
    freeKib?: number[];
    failUpgrade?: string;
    failUnpin?: string;
    failDeps?: boolean;
    interrupt?: boolean;
    args?: string[];
    script?: string;
    environment?: Record<string, string>;
};

function lines(values: string[]): string {
    return values.map((value) => value + "\n").join("");
}

const defaultFixture = {
    versions: ["git|2.56.0"],
    holds: [] as string[],
    installed: ["formula|git|2.55.0|git"],
    pinned: ["git 2.55.0"],
    upgrades: ["git|2.56.0"],
    deps: [] as string[],
    outdatedFormula: [] as string[],
    outdatedCask: [] as string[],
    arch: "arm64",
    freeKib: [20 * GiB],
    failUpgrade: "",
    failUnpin: "",
};

function helperScript(fixture: typeof defaultFixture): string {
    return `#!/bin/bash
BREW_VERSIONS=${shellArray(fixture.versions)}
BREW_HOLDS=${shellArray(fixture.holds)}
${helperBlock}
brew_sync_frozen_main "$@"
`;
}

function prepareHost(overrides: Fixture) {
    const fixture = { ...defaultFixture, ...overrides };
    const root = temporaryDirectory("brew-sync-frozen-test-");
    const bin = path.join(root, "bin");
    const state = path.join(root, "brew");
    const home = path.join(root, "home");
    const xdgState = path.join(root, "state");
    mkdirSync(bin);
    mkdirSync(state);
    mkdirSync(path.join(home, ".local", "bin"), { recursive: true });
    mkdirSync(path.join(xdgState, "dotfiles"), { recursive: true });
    writeExecutable(path.join(bin, "brew"), brewStub);
    writeExecutable(path.join(bin, "df"), dfStub);
    writeExecutable(path.join(bin, "uname"), unameStub);
    const stateFiles: Record<string, string[]> = {
        log: [],
        "auto-update": [],
        installed: fixture.installed,
        pinned: fixture.pinned,
        upgrades: fixture.upgrades,
        deps: fixture.deps,
        "outdated-formula": fixture.outdatedFormula,
        "outdated-cask": fixture.outdatedCask,
        df: fixture.freeKib.map(String),
    };
    for (const [name, values] of Object.entries(stateFiles)) {
        writeFileSync(path.join(state, name), lines(values));
    }
    if (fixture.holdRecord) {
        writeFileSync(path.join(xdgState, "dotfiles", "brew-holds"), lines(fixture.holdRecord));
    }

    const helper = path.join(home, ".local", "bin", "brew-sync-frozen");
    writeExecutable(helper, fixture.script ?? helperScript(fixture));

    const environment: Record<string, string | undefined> = { ...process.env };
    delete environment.XDG_CONFIG_HOME;
    delete environment.DOTFILES_BREW_SYNC;
    delete environment.HOMEBREW_NO_AUTO_UPDATE;
    Object.assign(
        environment,
        {
            PATH: `${bin}:/usr/bin:/bin`,
            HOME: home,
            XDG_STATE_HOME: xdgState,
            BREW_STATE: state,
            FAKE_ARCH: fixture.arch,
            FAIL_UPGRADE: fixture.failUpgrade,
            FAIL_UNPIN: fixture.failUnpin,
            INTERRUPT: fixture.interrupt ? "1" : "",
            FAIL_DEPS: fixture.failDeps ? "1" : "",
        },
        fixture.environment,
    );
    return { root, state, home, helper, environment };
}

function brewLog(state: string) {
    const log = readFileSync(path.join(state, "log"), "utf8")
        .split("\n")
        .filter(Boolean)
        .map((line) => {
            const separator = line.indexOf("|");
            return { xdg: line.slice(0, separator), call: line.slice(separator + 1) };
        });
    return {
        calls: log.map((entry) => entry.call),
        changes: log
            .map((entry) => entry.call)
            .filter((call) => /^(unpin|upgrade|pin) /.test(call)),
        xdg: log.map((entry) => entry.xdg),
        autoUpdate: readFileSync(path.join(state, "auto-update"), "utf8")
            .split("\n")
            .filter(Boolean),
        pinned: readFileSync(path.join(state, "pinned"), "utf8").split("\n").filter(Boolean),
    };
}

function runSync(fixture: Fixture = {}) {
    const { state, home, helper, environment } = prepareHost(fixture);
    // `kill -INT 0` signals the whole process group, as a terminal ^C does, so
    // the interrupt runs in the new session `script` opens.
    const command = fixture.interrupt
        ? ["script", "-q", "/dev/null", helper, ...(fixture.args ?? [])]
        : [helper, ...(fixture.args ?? [])];
    const result = Bun.spawnSync(command, {
        env: environment,
        stdin: "ignore",
        stdout: "pipe",
        stderr: "pipe",
    });
    return {
        status: result.exitCode,
        stdout: result.stdout.toString(),
        stderr: result.stderr.toString(),
        output: result.stdout.toString() + result.stderr.toString(),
        home,
        ...brewLog(state),
    };
}

describe("a sync upgrades every behind frozen package one at a time", () => {
    test("a behind formula is unpinned, upgraded and pinned again", () => {
        const result = runSync();
        expect(result.status, result.output).toBe(0);
        expect(result.changes).toEqual([
            "unpin --formula git",
            "upgrade --formula git",
            "pin --formula git",
        ]);
        expect(result.pinned).toEqual(["git 2.56.0"]);
    });

    test("a behind CLI cask and font cask use --cask for every call", () => {
        const result = runSync({
            versions: ["1password-cli|2.43.0", "font-hack-nerd-font|3.5.2"],
            installed: [
                "cask|1password-cli|2.41.0|1password-cli",
                "cask|font-hack-nerd-font|3.5.1|font-hack-nerd-font",
            ],
            pinned: ["1password-cli 2.41.0", "font-hack-nerd-font 3.5.1"],
            upgrades: ["1password-cli|2.43.0", "font-hack-nerd-font|3.5.2"],
        });
        expect(result.status, result.output).toBe(0);
        expect(result.changes).toEqual([
            "unpin --cask 1password-cli",
            "upgrade --cask 1password-cli",
            "pin --cask 1password-cli",
            "unpin --cask font-hack-nerd-font",
            "upgrade --cask font-hack-nerd-font",
            "pin --cask font-hack-nerd-font",
        ]);
    });

    test("a revision bump counts as behind", () => {
        const result = runSync({
            versions: ["cocoapods|1.17.0_1"],
            installed: ["formula|cocoapods|1.17.0|cocoapods"],
            pinned: ["cocoapods 1.17.0"],
            upgrades: ["cocoapods|1.17.0_1"],
        });
        expect(result.changes).toContain("upgrade --formula cocoapods");
    });

    test("a package at or above its reference version is left alone", () => {
        const result = runSync({
            versions: ["git|2.55.0", "tmux|3.7a"],
            installed: ["formula|git|2.55.0|git", "formula|tmux|3.10|tmux"],
            pinned: ["git 2.55.0", "tmux 3.10"],
        });
        expect(result.status, result.output).toBe(0);
        expect(result.changes).toEqual([]);
    });

    test("a failed upgrade is pinned again and the batch continues", () => {
        const result = runSync({
            versions: ["bat|0.27.0", "git|2.56.0"],
            installed: ["formula|bat|0.26.1|bat", "formula|git|2.55.0|git"],
            pinned: ["bat 0.26.1", "git 2.55.0"],
            upgrades: ["bat|0.27.0", "git|2.56.0"],
            failUpgrade: "bat",
        });
        expect(result.status).toBe(1);
        expect(result.changes).toEqual([
            "unpin --formula bat",
            "upgrade --formula bat",
            "pin --formula bat",
            "unpin --formula git",
            "upgrade --formula git",
            "pin --formula git",
        ]);
        expect(result.output).toContain("bat: upgrade failed");
    });

    test("a failed unpin skips the upgrade and the batch continues", () => {
        const result = runSync({
            versions: ["bat|0.27.0", "git|2.56.0"],
            installed: ["formula|bat|0.26.1|bat", "formula|git|2.55.0|git"],
            pinned: ["bat 0.26.1", "git 2.55.0"],
            upgrades: ["bat|0.27.0", "git|2.56.0"],
            failUnpin: "bat",
        });
        expect(result.status).toBe(1);
        expect(result.changes).toEqual([
            "unpin --formula bat",
            "unpin --formula git",
            "upgrade --formula git",
            "pin --formula git",
        ]);
    });

    test("an interrupted upgrade is pinned again", () => {
        const result = runSync({ interrupt: true });
        expect(result.changes).toEqual([
            "unpin --formula git",
            "upgrade --formula git",
            "pin --formula git",
        ]);
    });

    test("a tap formula is upgraded by its declared name", () => {
        const result = runSync({
            versions: ["schpet/tap/linear|2.7.0"],
            installed: ["formula|linear|2.6.0|schpet/tap/linear"],
            pinned: ["linear 2.6.0"],
            upgrades: ["linear|2.7.0"],
        });
        expect(result.changes).toEqual([
            "unpin --formula linear",
            "upgrade --formula schpet/tap/linear",
            "pin --formula linear",
        ]);
    });

    test("the command is installed only on macOS", () => {
        const managed = (os: string) => {
            const result = Bun.spawnSync(
                [
                    "chezmoi",
                    "managed",
                    "--source",
                    repositoryRoot,
                    "--config",
                    "/dev/null",
                    "--config-format",
                    "toml",
                    "--override-data",
                    JSON.stringify({ chezmoi: { os } }),
                ],
                { stdout: "pipe", stderr: "pipe" },
            );
            expect(result.exitCode, result.stderr.toString()).toBe(0);
            return result.stdout.toString().split("\n");
        };
        expect(managed("darwin")).toContain(".local/bin/brew-sync-frozen");
        expect(managed("linux")).not.toContain(".local/bin/brew-sync-frozen");
    });
});

describe("a sync upgrades a behind dependency first", () => {
    const aoeAndTmux: Fixture = {
        versions: ["aoe|1.26.0", "tmux|3.8"],
        installed: ["formula|aoe|1.14.0|aoe", "formula|tmux|3.7b|tmux"],
        pinned: ["aoe 1.14.0", "tmux 3.7b"],
        upgrades: ["aoe|1.26.0", "tmux|3.8"],
        deps: ["aoe: libevent ncurses tmux", "tmux: libevent ncurses"],
    };

    test("a behind dependency is upgraded before the formula that needs it", () => {
        const result = runSync(aoeAndTmux);
        expect(result.status, result.output).toBe(0);
        expect(result.calls).toContain("deps --formula --include-build --for-each aoe tmux");
        expect(result.changes).toEqual([
            "unpin --formula tmux",
            "upgrade --formula tmux",
            "pin --formula tmux",
            "unpin --formula aoe",
            "upgrade --formula aoe",
            "pin --formula aoe",
        ]);
    });

    test("a failed dependency lookup is warned and keeps row order", () => {
        const result = runSync({ ...aoeAndTmux, failDeps: true });
        expect(result.status, result.output).toBe(0);
        expect(result.stderr).toContain("brew deps failed; syncing in row order");
        expect(result.changes.filter((call) => call.startsWith("upgrade "))).toEqual([
            "upgrade --formula aoe",
            "upgrade --formula tmux",
        ]);
    });
});

describe("a sync reports each result and any overshoot", () => {
    test("an overshoot is warned", () => {
        const result = runSync({
            versions: ["AlexsJones/llmfit/llmfit|1.1.16"],
            installed: ["formula|llmfit|1.1.15|AlexsJones/llmfit/llmfit"],
            pinned: ["llmfit 1.1.15"],
            upgrades: ["llmfit|1.1.20"],
        });
        expect(result.status, result.output).toBe(0);
        expect(result.output).toContain("AlexsJones/llmfit/llmfit 1.1.15 → 1.1.20");
        expect(result.output).toContain("1.1.20 differs from the reference version 1.1.16");
    });

    test("a package still behind after its upgrade is reported", () => {
        const result = runSync({
            versions: ["git|2.57.0"],
            upgrades: ["git|2.56.0"],
        });
        expect(result.output).toContain("git 2.55.0 → 2.56.0");
        expect(result.output).toContain("git is still behind its reference version 2.57.0");
    });

    test("a version that lands on the reference is not warned", () => {
        const result = runSync();
        expect(result.output).toContain("git 2.55.0 → 2.56.0");
        expect(result.stderr).not.toContain("WARNING");
    });
});

describe("a sync never advances a held package or a package from another source", () => {
    test("a declared hold missing from the record is skipped and named", () => {
        const result = runSync({ holds: ["git|reason|exit condition"] });
        expect(result.status, result.output).toBe(0);
        expect(result.changes).toEqual([]);
        expect(result.output).toContain("git 2.55.0 is behind 2.56.0 but held; skipped");
    });

    test("a recorded hold is skipped and named", () => {
        const result = runSync({ holdRecord: ["git"] });
        expect(result.changes).toEqual([]);
        expect(result.output).toContain("held; skipped");
    });

    test("a package from another source is skipped with the switch command", () => {
        const result = runSync({
            versions: ["AlexsJones/llmfit/llmfit|1.1.16"],
            installed: ["formula|llmfit|1.1.15|homebrew/core/llmfit"],
            pinned: ["llmfit 1.1.15"],
            upgrades: ["llmfit|1.1.20"],
        });
        expect(result.changes).toEqual([]);
        expect(result.output).toContain(
            "Switch once with: brew unpin llmfit && brew uninstall llmfit && brew install AlexsJones/llmfit/llmfit",
        );
    });

    test("a held package that is not behind is not named", () => {
        const result = runSync({ versions: ["git|2.55.0"], holds: ["git|reason|exit condition"] });
        expect(result.output).not.toContain("held");
    });
});

describe("a sync can be previewed without changing anything", () => {
    test("the preview lists only the behind package and changes nothing", () => {
        const result = runSync({
            args: ["--list"],
            versions: ["bat|0.26.1", "git|2.56.0"],
            installed: ["formula|bat|0.26.1|bat", "formula|git|2.55.0|git"],
            pinned: ["bat 0.26.1", "git 2.55.0"],
            outdatedFormula: [
                "bat (0.26.1) < 0.27.0 [pinned at 0.26.1]",
                "git (2.55.0) < 2.57.0 [pinned at 2.55.0]",
            ],
        });
        expect(result.status, result.output).toBe(0);
        expect(result.stdout).toBe("git 2.55.0 → ref 2.56.0 (brew: 2.57.0)\n");
        expect(result.changes).toEqual([]);
        expect(result.calls.filter((call) => call.startsWith("outdated --cask"))).toEqual([]);
    });

    test("the brew column reads qualified tap names and casks, and is ? when brew omits one", () => {
        const result = runSync({
            args: ["--list"],
            versions: [
                "1password-cli|2.42.0",
                "AlexsJones/llmfit/llmfit|1.1.16",
                "achannarasappa/tap/ticker|5.3.0",
            ],
            installed: [
                "cask|1password-cli|2.41.0|1password-cli",
                "formula|llmfit|1.1.15|AlexsJones/llmfit/llmfit",
                "formula|ticker|5.2.1|achannarasappa/tap/ticker",
            ],
            pinned: ["1password-cli 2.41.0", "llmfit 1.1.15", "ticker 5.2.1"],
            outdatedFormula: ["alexsjones/llmfit/llmfit (1.1.15) < 1.1.20 [pinned at 1.1.15]"],
            outdatedCask: ["1password-cli (2.41.0) != 2.43.0 [pinned at 2.41.0]"],
        });
        expect(result.stdout.split("\n").filter(Boolean)).toEqual([
            "1password-cli 2.41.0 → ref 2.42.0 (brew: 2.43.0)",
            "AlexsJones/llmfit/llmfit 1.1.15 → ref 1.1.16 (brew: 1.1.20)",
            "achannarasappa/tap/ticker 5.2.1 → ref 5.3.0 (brew: ?)",
        ]);
        expect(result.calls).toContain("outdated --cask --greedy --verbose 1password-cli");
    });

    test("the installed version is the pinned one, as in the drift check", () => {
        const result = runSync({
            args: ["--list"],
            installed: ["formula|git|2.56.0|git"],
            pinned: ["git 2.55.0"],
        });
        expect(result.stdout).toBe("git 2.55.0 → ref 2.56.0 (brew: ?)\n");
    });

    test("amd64 adds the source-build note on stderr only", () => {
        const result = runSync({ args: ["--list"], arch: "x86_64" });
        expect(result.status, result.output).toBe(0);
        expect(result.stdout).toBe("git 2.55.0 → ref 2.56.0 (brew: ?)\n");
        expect(result.stderr).toContain("every formula upgrade here is a source build");
    });

    test("amd64 with nothing behind prints nothing at all", () => {
        const result = runSync({ args: ["--list"], arch: "x86_64", versions: ["git|2.55.0"] });
        expect(result.status).toBe(0);
        expect(result.output).toBe("");
    });

    test("amd64 below the floor still lists and exits 3", () => {
        const result = runSync({ args: ["--list"], arch: "x86_64", freeKib: [5 * GiB] });
        expect(result.status).toBe(3);
        expect(result.stdout).toBe("git 2.55.0 → ref 2.56.0 (brew: ?)\n");
        expect(result.changes).toEqual([]);
    });

    test("a failed brew list exits 1", () => {
        const result = runSync({
            args: ["--list"],
            script: `#!/bin/bash
BREW_VERSIONS=('git|2.56.0')
BREW_HOLDS=()
${helperBlock}
brew() { return 1; }
brew_sync_frozen_main "$@"
`,
        });
        expect(result.status).toBe(1);
        expect(result.stdout).toBe("");
    });
});

describe("a sync sees the third-party taps in any shell", () => {
    function renderedHelper(): string {
        return renderTemplate(helperTemplate, {
            machineType: "personal",
            chezmoi: { os: "darwin", arch: "amd64" },
        });
    }

    function linearReference(rendered: string): string {
        const reference = rendered.match(/"schpet\/tap\/linear\|([^"]+)"/)?.[1];
        if (!reference) throw new Error("Missing schpet/tap/linear row");
        return reference;
    }

    const tapFixture = (rendered: string): Fixture => ({
        script: rendered,
        installed: ["formula|linear|0.0.1|schpet/tap/linear"],
        pinned: ["linear 0.0.1"],
        upgrades: [`linear|${linearReference(rendered)}`],
    });

    test("a tap formula is found and upgraded from a shell without XDG_CONFIG_HOME", () => {
        const rendered = renderedHelper();
        const result = runSync(tapFixture(rendered));
        expect(result.status, result.output).toBe(0);
        expect(result.changes).toContain("upgrade --formula schpet/tap/linear");
        expect(result.xdg.length).toBeGreaterThan(0);
        expect(new Set(result.xdg)).toEqual(new Set([path.join(result.home, ".config")]));
    });

    test("a caller's XDG_CONFIG_HOME is kept", () => {
        const rendered = renderedHelper();
        const result = runSync({
            ...tapFixture(rendered),
            environment: { XDG_CONFIG_HOME: "/custom/config" },
        });
        expect(result.xdg.length).toBeGreaterThan(0);
        expect(new Set(result.xdg)).toEqual(new Set(["/custom/config"]));
    });

    test("brew never auto-updates, so a sync installs the version --list showed", () => {
        const result = runSync(tapFixture(renderedHelper()));
        expect(result.changes).toContain("upgrade --formula schpet/tap/linear");
        expect(new Set(result.autoUpdate)).toEqual(new Set(["1"]));
    });
});

describe("on amd64 a sync stops below a 13 GiB disk floor", () => {
    test("the floor blocks the first upgrade", () => {
        const result = runSync({ arch: "x86_64", freeKib: [5 * GiB] });
        expect(result.status).toBe(3);
        expect(result.changes).toEqual([]);
        expect(result.stderr).toContain("5.0 GiB free, below the 13 GiB floor");
    });

    test("the floor stops the batch midway", () => {
        const result = runSync({
            arch: "x86_64",
            versions: ["bat|0.27.0", "git|2.56.0"],
            installed: ["formula|bat|0.26.1|bat", "formula|git|2.55.0|git"],
            pinned: ["bat 0.26.1", "git 2.55.0"],
            upgrades: ["bat|0.27.0", "git|2.56.0"],
            freeKib: [20 * GiB, 12 * GiB],
        });
        expect(result.status).not.toBe(0);
        expect(result.changes).toEqual([
            "unpin --formula bat",
            "upgrade --formula bat",
            "pin --formula bat",
        ]);
        expect(result.pinned).toContain("git 2.55.0");
    });

    test("a failure before the floor stop is still named", () => {
        const result = runSync({
            arch: "x86_64",
            versions: ["bat|0.27.0", "git|2.56.0"],
            installed: ["formula|bat|0.26.1|bat", "formula|git|2.55.0|git"],
            pinned: ["bat 0.26.1", "git 2.55.0"],
            upgrades: ["bat|0.27.0", "git|2.56.0"],
            freeKib: [20 * GiB, 12 * GiB],
            failUpgrade: "bat",
        });
        expect(result.status).toBe(3);
        expect(result.stderr).toContain("Upgraded 0; failed: bat");
        expect(result.pinned).toContain("git 2.55.0");
    });

    test("arm64 skips the floor", () => {
        const result = runSync({ arch: "arm64", freeKib: [5 * GiB] });
        expect(result.status, result.output).toBe(0);
        expect(result.changes).toContain("upgrade --formula git");
    });
});

function renderedArray(rendered: string, name: string): string[] {
    const assignment = rendered.match(new RegExp(`^${name}=\\(\\n[\\s\\S]*?^\\)$`, "m"))?.[0];
    if (!assignment) throw new Error(`Missing ${name} array`);
    const result = Bun.spawnSync(
        ["/bin/bash", "-c", `${assignment}\nprintf '%s\\n' "\${${name}[@]}"`],
        { stdout: "pipe", stderr: "pipe" },
    );
    expect(result.exitCode, result.stderr.toString()).toBe(0);
    return result.stdout.toString().split("\n").filter(Boolean);
}

test.each(["personal", "work"])(
    "%s render: the helper carries the install script's version rows and hold names",
    (machineType) => {
        const data = {
            machineType,
            chezmoi: { os: "darwin", arch: "amd64", destDir: "/home/test" },
        };
        const installer = renderTemplate(installerTemplate, data);
        const helper = renderTemplate(helperTemplate, data);
        const holdNames = (rendered: string) =>
            renderedArray(rendered, "BREW_HOLDS").map((entry) => entry.split("|")[0]);
        expect(renderedArray(helper, "BREW_VERSIONS")).toEqual(
            renderedArray(installer, "BREW_VERSIONS"),
        );
        expect(renderedArray(helper, "BREW_VERSIONS").length).toBeGreaterThan(0);
        expect(holdNames(helper)).toEqual(holdNames(installer));
    },
);

test("work-only rows reach only the work render of the helper", () => {
    const render = (machineType: string) =>
        renderedArray(
            renderTemplate(helperTemplate, {
                machineType,
                chezmoi: { os: "darwin", arch: "amd64" },
            }),
            "BREW_VERSIONS",
        ).map((row) => row.split("|")[0]);
    expect(render("work")).toContain("zulu@17");
    expect(render("personal")).not.toContain("zulu@17");
});

const installer = readFileSync(installerTemplate, "utf8");
const offerBlock = installer.match(/# BEGIN BREW_SYNC_OFFER\n([\s\S]*?)# END BREW_SYNC_OFFER/)?.[1];
const confirmFunction = installer.match(/^confirm\(\) \{[\s\S]*?^\}/m)?.[0];
if (!offerBlock || !confirmFunction) throw new Error("Missing the sync offer or confirm()");

const helperStub = `#!/bin/bash
printf '%s\\n' "\${1:-sync}" >> "$HELPER_LOG"
if [ "$1" = --list ]; then
    printf '%s' "$LIST_OUTPUT"
    exit "\${LIST_STATUS:-0}"
fi
exit "\${SYNC_STATUS:-0}"
`;

type Offer = Fixture & {
    helper?: "stub" | "real" | "missing";
    listOutput?: string;
    listStatus?: number;
    syncStatus?: number;
    // yes or no answers a stubbed confirm(). An object runs the real confirm() with
    // `tty` as its terminal input, or with no terminal when it is null.
    reply?: "yes" | "no" | { tty: string | null };
    tty?: boolean;
    mode?: string;
};

const stubConfirm = `confirm() { printf 'CONFIRM: %s [%s]\\n' "$1" "\${2:-yes}"; [ "$CONFIRM_REPLY" = yes ]; }`;

function offerConfirm(root: string, reply: Offer["reply"]): string {
    if (typeof reply !== "object") return stubConfirm;
    const tty = path.join(root, reply.tty === null ? "no-tty" : "tty");
    if (reply.tty !== null) writeFileSync(tty, reply.tty);
    return confirmFunction!.replaceAll("/dev/tty", tty);
}

function installHelper(helper: string, kind: Offer["helper"]): void {
    if (kind === "missing") rmSync(helper);
    if (kind === "stub") writeExecutable(helper, helperStub);
}

function runOffer(overrides: Offer = {}) {
    const offer = { helper: "stub", listOutput: "", listStatus: 0, syncStatus: 0, ...overrides };
    const { root, state, helper, environment } = prepareHost({
        ...offer,
        environment: offer.mode === undefined ? {} : { DOTFILES_BREW_SYNC: offer.mode },
    });
    const helperLog = path.join(root, "helper.log");
    writeFileSync(helperLog, "");
    installHelper(helper, offer.helper);
    const harness = path.join(root, "offer.sh");
    writeFileSync(
        harness,
        `exec 2>&1
ERRORS=0
info() { printf '[dotfiles] %s\\n' "$*"; }
warn() { printf '[dotfiles] WARNING: %s\\n' "$*"; }
error() { printf '[dotfiles] ERROR: %s\\n' "$*"; ERRORS=$((ERRORS + 1)); }
${offerConfirm(root, offer.reply)}
tty_available() { [ "$TTY" = 1 ]; }
${offerBlock}
offer_brew_sync
printf 'ERROR_COUNT=%s\\n' "$ERRORS"
`,
    );
    const result = Bun.spawnSync(["/bin/bash", harness], {
        env: {
            ...environment,
            HELPER_LOG: helperLog,
            LIST_OUTPUT: offer.listOutput,
            LIST_STATUS: String(offer.listStatus),
            SYNC_STATUS: String(offer.syncStatus),
            CONFIRM_REPLY: offer.reply === "yes" ? "yes" : "no",
            TTY: offer.tty ? "1" : "0",
        },
        stdin: "ignore",
        stdout: "pipe",
        stderr: "pipe",
    });
    const output = result.stdout.toString() + result.stderr.toString();
    return {
        status: result.exitCode,
        output,
        offerOutput: output.replace(/^ERROR_COUNT=\d+\n$/m, ""),
        helperRuns: readFileSync(helperLog, "utf8").split("\n").filter(Boolean),
        ...brewLog(state),
    };
}

const behindLine = "git 2.55.0 → ref 2.56.0 (brew: 2.57.0)\n";

describe("the install script offers the sync once after the freeze pass", () => {
    test("the sync is offered once after apply_brew_freeze", () => {
        const call = installer.search(/^offer_brew_sync$/m);
        expect(call).toBeGreaterThan(installer.search(/^apply_brew_freeze$/m));
        expect(installer.indexOf("# Group 4:")).toBeGreaterThan(call);
        expect(installer.match(/^offer_brew_sync$/gm)).toHaveLength(1);
    });

    test("a behind package is listed, asked once, and synced on yes", () => {
        const result = runOffer({ helper: "real", reply: "yes" });
        expect(result.output).toContain("[dotfiles]   git 2.55.0 → ref 2.56.0 (brew: ?)");
        expect(result.output.match(/^CONFIRM: /gm)).toEqual(["CONFIRM: "]);
        expect(result.output).toContain("CONFIRM: Sync 1 behind frozen packages? [no]");
        expect(result.changes).toEqual([
            "unpin --formula git",
            "upgrade --formula git",
            "pin --formula git",
        ]);
        expect(result.pinned).toEqual(["git 2.56.0"]);
        expect(result.output).toContain("ERROR_COUNT=0");
    });

    test("a declined offer changes nothing", () => {
        const result = runOffer({ helper: "real", reply: "no" });
        expect(result.output).toContain("CONFIRM: ");
        expect(result.changes).toEqual([]);
    });

    test("an empty answer declines at a [y/N] prompt", () => {
        const result = runOffer({ helper: "real", reply: { tty: "\n" } });
        expect(result.output).toContain("[dotfiles] Sync 1 behind frozen packages? [y/N] ");
        expect(result.changes).toEqual([]);
    });

    test("nothing behind means no offer and no prompt", () => {
        const result = runOffer({ helper: "real", reply: "yes", versions: ["git|2.55.0"] });
        expect(result.offerOutput).toBe("");
        expect(result.changes).toEqual([]);
    });

    test("an amd64 host with nothing behind gets no note and no prompt", () => {
        const result = runOffer({
            helper: "real",
            reply: "yes",
            arch: "x86_64",
            versions: ["git|2.55.0"],
        });
        expect(result.offerOutput).toBe("");
    });

    test("amd64 warns that every upgrade is a source build before the prompt", () => {
        const result = runOffer({ helper: "real", reply: "yes", arch: "x86_64" });
        const note = result.output.indexOf("every formula upgrade here is a source build");
        expect(note).toBeGreaterThan(-1);
        expect(result.output.indexOf("CONFIRM: ")).toBeGreaterThan(note);
        expect(result.changes).toContain("upgrade --formula git");
    });

    test("amd64 below the floor gets no offer and a warning", () => {
        const result = runOffer({
            helper: "real",
            reply: "yes",
            arch: "x86_64",
            freeKib: [5 * GiB],
        });
        expect(result.output).not.toContain("CONFIRM: ");
        expect(result.output).toContain("WARNING: The sync needs 13 GiB free on amd64");
        expect(result.changes).toEqual([]);
        expect(result.output).toContain("ERROR_COUNT=0");
    });

    test("a missing helper is a warning and no offer", () => {
        const result = runOffer({ helper: "missing", reply: "yes" });
        expect(result.output).toContain("brew-sync-frozen is missing; no sync offered");
        expect(result.output).not.toContain("CONFIRM: ");
        expect(result.output).toContain("ERROR_COUNT=0");
    });

    test("a failed --list is a warning and no offer", () => {
        const result = runOffer({ listOutput: behindLine, listStatus: 1, reply: "yes" });
        expect(result.output).toContain("brew-sync-frozen --list failed (exit 1)");
        expect(result.helperRuns).toEqual(["--list"]);
        expect(result.output).toContain("ERROR_COUNT=0");
    });
});

describe("only a person at a terminal can accept the sync", () => {
    test("a run without a TTY upgrades nothing", () => {
        const result = runOffer({ helper: "real", reply: { tty: null } });
        expect(result.output).toContain("No TTY available");
        expect(result.changes).toEqual([]);
    });

    test("no skips the offer without running the helper", () => {
        const result = runOffer({ listOutput: behindLine, reply: "yes", mode: "no" });
        expect(result.helperRuns).toEqual([]);
        expect(result.offerOutput).toBe("");
    });

    test("yes accepts at a terminal without a prompt", () => {
        const result = runOffer({ helper: "real", mode: "yes", tty: true });
        expect(result.output).not.toContain("CONFIRM: ");
        expect(result.changes).toEqual([
            "unpin --formula git",
            "upgrade --formula git",
            "pin --formula git",
        ]);
    });

    test("yes without a TTY upgrades nothing and warns", () => {
        const result = runOffer({ listOutput: behindLine, mode: "yes", tty: false });
        expect(result.helperRuns).toEqual(["--list"]);
        expect(result.output).toContain("the sync needs a terminal; nothing upgraded");
        expect(result.output).not.toContain("CONFIRM: ");
    });

    test("an unknown value is warned about and falls back to the prompt", () => {
        const result = runOffer({ listOutput: behindLine, mode: "maybe", reply: "no" });
        expect(result.output).toContain("DOTFILES_BREW_SYNC=maybe is neither yes nor no");
        expect(result.output).toContain("CONFIRM: Sync 1 behind frozen packages? [no]");
        expect(result.helperRuns).toEqual(["--list"]);
    });
});

describe("a failed sync is a warning in the install script", () => {
    test.each([1, 3])("a sync that exits %i leaves the error count unchanged", (syncStatus) => {
        const result = runOffer({ listOutput: behindLine, reply: "yes", syncStatus });
        expect(result.helperRuns).toEqual(["--list", "sync"]);
        expect(result.output).toContain(
            "WARNING: The sync did not finish cleanly; check with brew-sync-frozen --list",
        );
        expect(result.output).toContain("ERROR_COUNT=0");
    });

    test("a real failed upgrade is a warning", () => {
        const result = runOffer({ helper: "real", reply: "yes", failUpgrade: "git" });
        expect(result.changes).toContain("pin --formula git");
        expect(result.output).toContain("WARNING: The sync did not finish cleanly");
        expect(result.output).toContain("ERROR_COUNT=0");
    });
});

// Replies to terminal queries (OSC 11 background colour, cursor position) that an
// earlier step left in the input buffer, as seen on the work Mac on 2026-12-04.
const terminalReplies = "\x1b]11;rgb:1e1e/1e1e/2e2e\x1b\\\x1b[56;1R";

describe("confirm() takes an optional no default", () => {
    test.each([
        ["\n", "no", false],
        ["y\n", "no", true],
        ["Y\n", "no", true],
        ["n\n", "no", false],
        ["\n", undefined, true],
        ["n\n", undefined, false],
        [`${terminalReplies}y\n`, "no", true],
        [`${terminalReplies}n\n`, undefined, false],
        ["\x1b]11;rgb:0/0/0\x07y\n", "no", true],
    ] as const)("reply %j with default %p accepts: %p", (reply, mode, accepts) => {
        const root = temporaryDirectory("brew-sync-confirm-test-");
        const tty = path.join(root, "tty");
        writeFileSync(tty, reply);
        const result = Bun.spawnSync(
            [
                "/bin/bash",
                "-c",
                `warn() { printf 'WARNING: %s\\n' "$*"; }
${confirmFunction!.replaceAll("/dev/tty", tty)}
if confirm "Proceed?"${mode ? " no" : ""}; then echo; echo ACCEPTED; else echo; echo DECLINED; fi`,
            ],
            { stdout: "pipe", stderr: "pipe" },
        );
        const output = result.stdout.toString();
        expect(output).toContain(mode ? "Proceed? [y/N] " : "Proceed? [Y/n] ");
        expect(output).toContain(accepts ? "ACCEPTED" : "DECLINED");
    });
});
