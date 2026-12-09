import { afterEach, describe, expect, setDefaultTimeout, test } from "bun:test";
import { chmod, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

setDefaultTimeout(30_000);

const repositoryRoot = path.resolve(import.meta.dir, "..");
const installerTemplate = path.join(repositoryRoot, "run_onchange_install-packages.sh.tmpl");
const temporaryDirectories: string[] = [];

afterEach(async () => {
    await Promise.all(
        temporaryDirectories
            .splice(0)
            .map((directory) => rm(directory, { recursive: true, force: true })),
    );
});

function run(command: string[], env?: Record<string, string>) {
    const result = Bun.spawnSync(command, {
        cwd: repositoryRoot,
        env,
        stdout: "pipe",
        stderr: "pipe",
    });
    return {
        exitCode: result.exitCode,
        stdout: result.stdout.toString(),
        stderr: result.stderr.toString(),
    };
}

const renders = new Map<string, string>();

function render(os: string, arch = "arm64", machineType = "personal"): string {
    const key = `${os}|${arch}|${machineType}`;
    const cached = renders.get(key);
    if (cached !== undefined) return cached;
    const result = run(
        [
            "chezmoi",
            "execute-template",
            "--source",
            repositoryRoot,
            "--config",
            "/dev/null",
            "--config-format",
            "toml",
            "--override-data",
            JSON.stringify({
                machineType,
                chezmoi: { os, arch, destDir: "/home/test" },
            }),
            "--file",
            installerTemplate,
        ],
        { ...process.env } as Record<string, string>,
    );
    expect(result.exitCode, result.stderr).toBe(0);
    renders.set(key, result.stdout);
    return result.stdout;
}

async function makeRoot(prefix: string): Promise<string> {
    const root = await mkdtemp(path.join(tmpdir(), prefix));
    temporaryDirectories.push(root);
    return root;
}

function between(rendered: string, from: string, to: string): string {
    const start = rendered.indexOf(from);
    const end = rendered.indexOf(to);
    expect(start, `missing ${from}`).toBeGreaterThan(-1);
    expect(end, `missing ${to}`).toBeGreaterThan(start);
    return rendered.slice(start, end);
}

const specLine = (rendered: string) =>
    rendered.split("\n").filter((line) => line.startsWith("AGENT_DEVICE_SPEC="));

function pinnedVersion(): string {
    const [line] = specLine(render("darwin"));
    const match = /^AGENT_DEVICE_SPEC="agent-device@(\d+\.\d+\.\d+)"$/.exec(line ?? "");
    expect(match, "AGENT_DEVICE_SPEC must pin an exact version").not.toBeNull();
    return match![1]!;
}

async function writeExecutable(file: string, body: string) {
    await writeFile(file, `#!/bin/sh\n${body}\n`);
    await chmod(file, 0o755);
}

interface StepOptions {
    node?: boolean;
    npm?: boolean;
    // A version string, "empty" (prints nothing), "fail" (exits 1), or null (not on PATH).
    agentDevice?: string | "empty" | "fail" | null;
    answer?: "yes" | "no";
    npmExit?: number;
    // null makes xcode-select exit 1.
    xcodePath?: string | null;
}

// Runs the agent-device and Xcode groups of the darwin render with the real info/warn/error
// helpers, a stub confirm, and stub binaries ahead of /usr/bin:/bin on PATH.
async function runAgentDeviceGroups(options: StepOptions = {}) {
    const {
        node = true,
        npm = true,
        agentDevice = null,
        answer = "yes",
        npmExit = 0,
        xcodePath = "/Applications/Xcode.app/Contents/Developer",
    } = options;
    const rendered = render("darwin");
    const helpers = between(rendered, "info() {", "run_claude_step() {");
    const groups = between(rendered, "# Group 6.7: agent-device", "# Group 7: Plannotator");
    const root = await makeRoot("agent-device-groups-");
    const bin = path.join(root, "bin");
    await mkdir(bin);
    if (node) await writeExecutable(path.join(bin, "node"), "exit 0");
    if (npm) {
        await writeExecutable(
            path.join(bin, "npm"),
            `echo "$*" >> "$STUB_LOG/npm.log"\nexit "$NPM_EXIT"`,
        );
    }
    if (agentDevice !== null) {
        await writeExecutable(
            path.join(bin, "agent-device"),
            `case "$AD_VERSION" in\n    fail) exit 1 ;;\n    empty) exit 0 ;;\n    *) echo "$AD_VERSION" ;;\nesac`,
        );
    }
    await writeExecutable(
        path.join(bin, "xcode-select"),
        `echo "$*" >> "$STUB_LOG/xcode-select.log"\n[ -n "$XCODE_PATH" ] || exit 1\necho "$XCODE_PATH"`,
    );
    for (const forbidden of ["sudo", "xcodebuild"]) {
        await writeExecutable(
            path.join(bin, forbidden),
            `echo "$0 $*" >> "$STUB_LOG/forbidden.log"`,
        );
    }
    const script = path.join(root, "groups.sh");
    await writeFile(
        script,
        [
            "ERRORS=0",
            specLine(rendered)[0],
            helpers,
            'confirm() { printf "CONFIRM: %s\\n" "$1"; [ "$CONFIRM_ANSWER" = yes ]; }',
            groups,
            'echo "CONTINUED"',
            'echo "ERRORS=$ERRORS"',
        ].join("\n"),
    );
    const result = run(["/bin/bash", script], {
        PATH: `${bin}:/usr/bin:/bin`,
        STUB_LOG: root,
        CONFIRM_ANSWER: answer,
        NPM_EXIT: String(npmExit),
        AD_VERSION: agentDevice === null ? "" : agentDevice,
        XCODE_PATH: xcodePath ?? "",
    });
    const readLog = async (name: string) => readFile(path.join(root, name), "utf8").catch(() => "");
    return {
        ...result,
        output: result.stdout + result.stderr,
        npmCalls: (await readLog("npm.log")).split("\n").filter(Boolean),
        xcodeSelectCalls: (await readLog("xcode-select.log")).split("\n").filter(Boolean),
        forbiddenCalls: (await readLog("forbidden.log")).split("\n").filter(Boolean),
        errors: Number(/ERRORS=(\d+)/.exec(result.stdout)?.[1]),
    };
}

describe("agent-device install step", () => {
    test("fresh machine confirmed installs the exact pin", async () => {
        const pin = pinnedVersion();
        const result = await runAgentDeviceGroups({ agentDevice: null, answer: "yes" });
        expect(result.exitCode, result.stderr).toBe(0);
        expect(result.output).toContain("CONFIRM: Install agent-device");
        expect(result.output).toContain(pin);
        expect(result.npmCalls).toEqual([`install -g agent-device@${pin}`]);
        expect(result.errors).toBe(0);
    });

    test("fresh machine declined runs no npm and continues", async () => {
        const result = await runAgentDeviceGroups({ agentDevice: null, answer: "no" });
        expect(result.npmCalls).toEqual([]);
        expect(result.output).toContain("CONTINUED");
        expect(result.errors).toBe(0);
    });

    test("matching version skips with no prompt and no npm", async () => {
        const result = await runAgentDeviceGroups({ agentDevice: pinnedVersion() });
        expect(result.output).not.toContain("CONFIRM: Install agent-device");
        expect(result.output).not.toContain("CONFIRM: Reinstall agent-device");
        expect(result.output).toMatch(/agent-device.*already/);
        expect(result.npmCalls).toEqual([]);
        expect(result.errors).toBe(0);
    });

    test("drift names both versions and reinstalls the pin when confirmed", async () => {
        const pin = pinnedVersion();
        const result = await runAgentDeviceGroups({ agentDevice: "0.0.1", answer: "yes" });
        expect(result.output).toMatch(
            new RegExp(
                `CONFIRM: Reinstall agent-device ${pin.replaceAll(".", "\\.")} \\(installed: 0\\.0\\.1\\)`,
            ),
        );
        expect(result.npmCalls).toEqual([`install -g agent-device@${pin}`]);
        expect(result.errors).toBe(0);
    });

    test("drift declined runs no npm", async () => {
        const result = await runAgentDeviceGroups({ agentDevice: "0.0.1", answer: "no" });
        expect(result.output).toContain("CONFIRM: Reinstall agent-device");
        expect(result.npmCalls).toEqual([]);
        expect(result.output).toContain("CONTINUED");
    });

    test.each(["fail", "empty"] as const)(
        "a --version that is %s counts as drift shown as unknown",
        async (mode) => {
            const pin = pinnedVersion();
            const result = await runAgentDeviceGroups({ agentDevice: mode, answer: "yes" });
            expect(result.output).toContain("(installed: unknown)");
            expect(result.npmCalls).toEqual([`install -g agent-device@${pin}`]);
        },
    );

    test("a padded pin followed by a notice line still matches and skips", async () => {
        const result = await runAgentDeviceGroups({
            agentDevice: `  ${pinnedVersion()}  \nUpdate available: run npm i -g agent-device`,
        });
        expect(result.output).toMatch(/agent-device.*already/);
        expect(result.output).not.toContain("CONFIRM:");
        expect(result.npmCalls).toEqual([]);
    });

    test("a leading non-version line counts as drift even when the pin follows", async () => {
        const pin = pinnedVersion();
        const result = await runAgentDeviceGroups({
            agentDevice: `Update available\n${pin}`,
            answer: "yes",
        });
        expect(result.output).toContain(`CONFIRM: Reinstall agent-device ${pin}`);
        expect(result.output).not.toMatch(/already/);
        expect(result.npmCalls).toEqual([`install -g agent-device@${pin}`]);
    });

    test.each([
        ["node", { node: false }],
        ["npm", { npm: false }],
    ] as const)("missing %s warns, asks nothing and runs no npm", async (_name, missing) => {
        const result = await runAgentDeviceGroups({ ...missing, agentDevice: null });
        expect(result.output).toMatch(/WARNING: node\/npm is not available.*agent-device/);
        expect(result.output).not.toContain("CONFIRM: Install agent-device");
        expect(result.npmCalls).toEqual([]);
        expect(result.output).toContain("CONTINUED");
        expect(result.errors).toBe(0);
    });

    test.each([null, "0.0.1"])(
        "a failing npm install is one counted error and the script continues (installed: %p)",
        async (installed) => {
            const result = await runAgentDeviceGroups({
                agentDevice: installed,
                answer: "yes",
                npmExit: 1,
                xcodePath: "/Library/Developer/CommandLineTools",
            });
            expect(result.output).toMatch(/ERROR: Failed to install agent-device/);
            expect(result.errors).toBe(1);
            expect(result.output).toContain("CONTINUED");
            expect(result.stderr).toContain("sudo xcode-select -s");
        },
    );

    test("personal and work renders hold the same step", () => {
        const slice = (machineType: string) =>
            between(
                render("darwin", "arm64", machineType),
                "# Group 6.7: agent-device",
                "# Group 7: Plannotator",
            );
        expect(slice("work")).toBe(slice("personal"));
        expect(specLine(render("darwin", "arm64", "work"))).toEqual(
            specLine(render("darwin", "arm64", "personal")),
        );
    });

    test("the pin is defined once, above the OS branch", () => {
        for (const os of ["darwin", "linux"]) {
            expect(specLine(render(os))).toHaveLength(1);
        }
        const rendered = render("darwin");
        expect(rendered.indexOf("AGENT_DEVICE_SPEC=")).toBeLessThan(
            rendered.indexOf("# Group 6.7: agent-device"),
        );
        expect(rendered.indexOf("AGENT_DEVICE_SPEC=")).toBeLessThan(
            rendered.indexOf("# macOS — install via Homebrew"),
        );
    });

    test("the group sits after fallow and before Plannotator", () => {
        const rendered = render("darwin");
        const fallow = rendered.indexOf("# Group 6.5: fallow");
        const device = rendered.indexOf("# Group 6.7: agent-device");
        const xcode = rendered.indexOf("# Group 6.8: Xcode");
        const plannotator = rendered.indexOf("# Group 7: Plannotator");
        expect(fallow).toBeGreaterThan(-1);
        expect(device).toBeGreaterThan(fallow);
        expect(xcode).toBeGreaterThan(device);
        expect(plannotator).toBeGreaterThan(xcode);
    });
});

describe("Xcode selection warning", () => {
    const sudoCommands = [
        "sudo xcode-select -s /Applications/Xcode.app/Contents/Developer",
        "sudo xcodebuild -runFirstLaunch",
    ];

    test("Command Line Tools path warns with both commands and no error", async () => {
        const result = await runAgentDeviceGroups({
            xcodePath: "/Library/Developer/CommandLineTools",
        });
        for (const command of sudoCommands) {
            expect(result.stderr).toContain(command);
        }
        expect(result.stderr).toContain("WARNING:");
        expect(result.errors).toBe(0);
        expect(result.output).toContain("CONTINUED");
    });

    test("the warning runs no sudo, xcodebuild or xcode-select -s", async () => {
        const result = await runAgentDeviceGroups({
            xcodePath: "/Library/Developer/CommandLineTools",
        });
        expect(result.forbiddenCalls).toEqual([]);
        expect(result.xcodeSelectCalls).toEqual(["-p"]);
    });

    test.each([
        "/Applications/Xcode.app/Contents/Developer",
        "/Applications/Xcode-beta.app/Contents/Developer",
        "/Applications/Xcode-27.0.app/Contents/Developer",
    ])("%s prints no warning", async (xcodePath) => {
        const result = await runAgentDeviceGroups({ xcodePath });
        expect(result.output).not.toContain("xcode-select -s");
        expect(result.output).not.toContain("runFirstLaunch");
        expect(result.errors).toBe(0);
        expect(result.output).toContain("CONTINUED");
    });

    test("a failing xcode-select -p prints the same warning and continues", async () => {
        const result = await runAgentDeviceGroups({ xcodePath: null });
        for (const command of sudoCommands) {
            expect(result.stderr).toContain(command);
        }
        expect(result.errors).toBe(0);
        expect(result.output).toContain("CONTINUED");
    });

    test("a path that merely contains Xcode outside an .app bundle warns", async () => {
        const result = await runAgentDeviceGroups({ xcodePath: "/Users/dev/Xcode/Developer" });
        expect(result.stderr).toContain(sudoCommands[0]);
    });

    test("a non-Xcode bundle nested under an Xcode directory warns", async () => {
        const result = await runAgentDeviceGroups({
            xcodePath: "/opt/Xcode/Tools.app/Contents/Developer",
        });
        expect(result.stderr).toContain(sudoCommands[0]);
        expect(result.output).toContain("CONTINUED");
    });

    test("the check runs when the agent-device prompt is declined or node is missing", async () => {
        const declined = await runAgentDeviceGroups({
            agentDevice: null,
            answer: "no",
            xcodePath: "/Library/Developer/CommandLineTools",
        });
        expect(declined.stderr).toContain(sudoCommands[0]);
        const noNode = await runAgentDeviceGroups({
            node: false,
            xcodePath: "/Library/Developer/CommandLineTools",
        });
        expect(noNode.stderr).toContain(sudoCommands[0]);
    });
});

describe("non-macOS manual instructions", () => {
    test("the linux render passes bash -n", async () => {
        const root = await makeRoot("agent-device-linux-");
        const script = path.join(root, "install.sh");
        await writeFile(script, render("linux"));
        const result = run(["/bin/bash", "-n", script]);
        expect(result.exitCode, result.stderr).toBe(0);
    });

    test("prints the pinned npm install line", async () => {
        const pin = pinnedVersion();
        const root = await makeRoot("agent-device-linux-");
        const script = path.join(root, "install.sh");
        // The script redirects to /dev/tty, which a test run does not have.
        const runnable = render("linux")
            .split("\n")
            .filter((line) => line !== "exec > /dev/tty 2>&1")
            .join("\n");
        await writeFile(script, runnable);
        const result = run(["/bin/bash", script], { PATH: "/usr/bin:/bin" });
        expect(result.exitCode, result.stderr).toBe(0);
        expect(result.stdout + result.stderr).toContain(`npm install -g agent-device@${pin}`);
    });
});

describe("agent-device skill", () => {
    const agents = "claude-code opencode junie codex";

    test("the darwin render installs the skill for four agents", () => {
        expect(render("darwin")).toContain(
            `install_skill "callstack/agent-device" "agent-device" "${agents}"`,
        );
    });

    test("the skill row follows the greptile rows", () => {
        const rendered = render("darwin");
        const last = rendered.indexOf('install_skill "greptileai/skills" "cli-review"');
        const row = rendered.indexOf('install_skill "callstack/agent-device"');
        expect(last).toBeGreaterThan(-1);
        expect(row).toBeGreaterThan(last);
    });

    test("no render names the skills agent-device already ships", () => {
        for (const os of ["darwin", "linux"]) {
            const rendered = render(os);
            for (const name of ["android-emulator", "ios-simulator", "dogfood"]) {
                expect(rendered, `${os} names ${name}`).not.toContain(name);
            }
        }
    });

    test("the linux render prints the npx skill line", () => {
        expect(render("linux")).toContain(
            `npx -y skills add callstack/agent-device --skill agent-device -g -y --agent ${agents}`,
        );
    });
});

describe("Renovate pin tracking", () => {
    interface RegexManager {
        customType: string;
        managerFilePatterns: string[];
        matchStrings: string[];
        depNameTemplate?: string;
        datasourceTemplate?: string;
    }

    const scriptName = path.basename(installerTemplate);

    async function scriptManagers(): Promise<RegexManager[]> {
        const config = JSON.parse(
            await readFile(path.join(repositoryRoot, "renovate.json"), "utf8"),
        );
        return (config.customManagers as RegexManager[]).filter((manager) =>
            manager.managerFilePatterns.some((pattern) =>
                new RegExp(pattern.replace(/^\/|\/$/g, "")).test(scriptName),
            ),
        );
    }

    function extract(manager: RegexManager, source: string) {
        return manager.matchStrings.flatMap((matchString) =>
            [...source.matchAll(new RegExp(matchString, "g"))].map((match) => ({
                depName: match.groups?.depName ?? manager.depNameTemplate,
                currentValue: match.groups?.currentValue,
                datasource: manager.datasourceTemplate,
            })),
        );
    }

    test("a manager extracts the pin as the npm package agent-device", async () => {
        const source = await readFile(installerTemplate, "utf8");
        const found = (await scriptManagers())
            .flatMap((manager) => extract(manager, source))
            .filter((dependency) => dependency.depName === "agent-device");
        expect(found).toEqual([
            { depName: "agent-device", currentValue: pinnedVersion(), datasource: "npm" },
        ]);
    });

    test("the existing colon-prefixed manager extracts nothing named agent-device", async () => {
        const source = await readFile(installerTemplate, "utf8");
        const legacy = (await scriptManagers()).filter((manager) =>
            manager.matchStrings.some((matchString) => matchString.startsWith(":")),
        );
        expect(legacy.length).toBeGreaterThan(0);
        const names = legacy.flatMap((manager) =>
            extract(manager, source).map((dependency) => dependency.depName),
        );
        expect(names).not.toContain("agent-device");
        expect(names.length).toBeGreaterThan(0);
    });
});

test("the legacy colon-prefixed manager extracts no dependency from the agent-device pin", async () => {
    const source = await readFile(
        path.join(repositoryRoot, "run_onchange_install-packages.sh.tmpl"),
        "utf8",
    );
    const config = JSON.parse(await readFile(path.join(repositoryRoot, "renovate.json"), "utf8"));
    const legacy = config.customManagers.filter((manager: { matchStrings: string[] }) =>
        manager.matchStrings.some((matchString) => matchString.startsWith(":")),
    );
    const pin = /AGENT_DEVICE_SPEC="agent-device@([^"]+)"/.exec(source)![1];
    const bogus = legacy.flatMap((manager: { matchStrings: string[] }) =>
        manager.matchStrings.flatMap((matchString) =>
            [...source.matchAll(new RegExp(matchString, "g"))]
                .filter(
                    (match) =>
                        match.groups?.currentValue === pin ||
                        match.groups?.depName?.includes("AGENT_DEVICE_SPEC"),
                )
                .map((match) => ({
                    depName: match.groups?.depName?.slice(-60),
                    currentValue: match.groups?.currentValue,
                })),
        ),
    );
    expect(bogus).toEqual([]);
});

const zshrcTemplate = path.join(repositoryRoot, "dot_zshrc.tmpl");
const studioJbr = "/Applications/Android Studio.app/Contents/jbr/Contents/Home";

function renderZshrc(os: string): string {
    const result = run([
        "chezmoi",
        "execute-template",
        "--config",
        "/dev/null",
        "--config-format",
        "toml",
        "--override-data",
        JSON.stringify({
            machineType: "personal",
            chezmoi: { os, arch: "arm64", homeDir: "/home/test", destDir: "/home/test" },
        }),
        "--file",
        zshrcTemplate,
    ]);
    expect(result.exitCode, result.stderr).toBe(0);
    return result.stdout;
}

function androidBlock(): string {
    const block = renderZshrc("darwin").match(
        /^export ANDROID_HOME=[\s\S]*?^unset _studio_jbr$/m,
    )?.[0];
    expect(block, "Android block").toBeDefined();
    return block as string;
}

async function sourceAndroidBlock(jbr: string, home: string) {
    const script = `${androidBlock().replaceAll(studioJbr, jbr)}
print -r -- "ANDROID_HOME=$ANDROID_HOME"
print -r -- "PATH=$PATH"
print -r -- "JAVA_HOME=\${JAVA_HOME-unset}"
`;
    const result = run(["/bin/zsh", "-f", "-c", script], { PATH: "/usr/bin:/bin", HOME: home });
    expect(result.exitCode, result.stderr).toBe(0);
    const lines = new Map(
        result.stdout
            .trim()
            .split("\n")
            .map((line) => [line.slice(0, line.indexOf("=")), line.slice(line.indexOf("=") + 1)]),
    );
    return { env: lines, stdout: result.stdout };
}

async function tempDirectory(): Promise<string> {
    const directory = await mkdtemp(path.join(tmpdir(), "agent-device-zshrc-"));
    temporaryDirectories.push(directory);
    return directory;
}

describe("Android environment in the macOS zshrc", () => {
    test("the block names the real Android Studio JBR path", () => {
        expect(androidBlock()).toContain(`"${studioJbr}"`);
    });

    test("with Android Studio present it sets ANDROID_HOME, appends PATH and sets JAVA_HOME", async () => {
        const home = await tempDirectory();
        const jbr = path.join(home, "jbr");
        await mkdir(jbr);
        const { env } = await sourceAndroidBlock(jbr, home);
        const sdk = `${home}/Library/Android/sdk`;
        expect(env.get("ANDROID_HOME")).toBe(sdk);
        expect(env.get("PATH")).toBe(`/usr/bin:/bin:${sdk}/platform-tools:${sdk}/emulator`);
        expect(env.get("JAVA_HOME")).toBe(jbr);
    });

    test("without Android Studio it still sets the SDK entries and leaves JAVA_HOME unset", async () => {
        const home = await tempDirectory();
        const { env } = await sourceAndroidBlock(path.join(home, "missing"), home);
        const sdk = `${home}/Library/Android/sdk`;
        expect(env.get("ANDROID_HOME")).toBe(sdk);
        expect(env.get("PATH")).toBe(`/usr/bin:/bin:${sdk}/platform-tools:${sdk}/emulator`);
        expect(env.get("JAVA_HOME")).toBe("unset");
    });

    test("it does not export a pre-existing JAVA_HOME away when Studio is missing", async () => {
        const home = await tempDirectory();
        const script = `export JAVA_HOME=/opt/jdk\n${androidBlock().replaceAll(studioJbr, path.join(home, "missing"))}\nprint -r -- $JAVA_HOME`;
        const result = run(["/bin/zsh", "-f", "-c", script], { PATH: "/usr/bin:/bin", HOME: home });
        expect(result.stdout.trim()).toBe("/opt/jdk");
    });

    test("the block comes after the pnpm block", () => {
        const rendered = renderZshrc("darwin");
        expect(rendered.indexOf("export ANDROID_HOME=")).toBeGreaterThan(
            rendered.indexOf("# pnpm end"),
        );
    });

    test("the linux render has no Android environment", () => {
        const rendered = renderZshrc("linux");
        expect(rendered).not.toContain("ANDROID_HOME");
        expect(rendered).not.toContain("JAVA_HOME");
        expect(rendered).not.toContain("platform-tools");
    });
});

describe("agent-device stays out of update-extra, the notifier env and MCP config", () => {
    const mcpConfigFiles = [
        ".mcp.json",
        "opencode.json",
        "dot_config/opencode/opencode.jsonc",
        "dot_config/opencode/modify_private_cli.json",
        "dot_junie/mcp/modify_mcp.json.tmpl",
        "run_onchange_install-packages.sh.tmpl",
    ];

    test("update-extra names no agent-device step", () => {
        const source = Bun.file(path.join(repositoryRoot, "dot_zshrc.tmpl"));
        return source.text().then((text) => {
            const body = text.match(/^update-extra\(\) \{\n[\s\S]*?^\}$/m)?.[0];
            expect(body, "update-extra body").toBeDefined();
            expect(body).not.toMatch(/agent-device/i);
        });
    });

    test("no tracked file outside openspec sets the update-notifier variable", () => {
        const variable = "AGENT_DEVICE_NO_UPDATE_NOTIFIER";
        const self = path.relative(repositoryRoot, import.meta.path);
        const tracked = run(["git", "ls-files", "-z"]).stdout.split("\0").filter(Boolean);
        const offenders: string[] = [];
        for (const file of tracked) {
            if (file.startsWith("openspec/") || file === self) continue;
            const content = Bun.spawnSync(["grep", "-lIF", variable, file], {
                cwd: repositoryRoot,
            });
            if (content.exitCode === 0) offenders.push(file);
        }
        expect(offenders).toEqual([]);
    });

    const registersAgentDeviceMcp = (text: string) =>
        [
            /agent-device[^\n]{0,60}\bmcp\b/,
            /["']agent-device["']\s*:/,
            /\bmcp\s+add\s+\S*\s*agent-device/,
        ].some((pattern) => pattern.test(text));

    test.each([
        "agent-device:agent-device:mcp",
        "device:npx:-y:agent-device@0.21.44:mcp",
        '"command": ["agent-device", "mcp"]',
        '"command": "agent-device", "args": ["mcp"]',
    ])("the guard catches %s", (sample) => {
        expect(registersAgentDeviceMcp(sample)).toBe(true);
    });

    test.each(mcpConfigFiles)("%s registers no agent-device MCP server", async (file) => {
        const text = await readFile(path.join(repositoryRoot, file), "utf8");
        expect(registersAgentDeviceMcp(text)).toBe(false);
    });
});

describe("documented AVD creation", () => {
    const docs = ["README.md", "docs/manual.html"];

    async function docText(file: string): Promise<string> {
        const raw = await readFile(path.join(repositoryRoot, file), "utf8");
        return raw
            .replace(/<[^>]+>/g, "")
            .replaceAll("&lt;", "<")
            .replaceAll("&gt;", ">")
            .replaceAll("&amp;", "&")
            .replaceAll("`", "")
            .replace(/\s+/g, " ");
    }

    test.each(docs)(
        "%s calls avdmanager by full path, names its package and the Intel image",
        async (file) => {
            const text = await docText(file);
            const invocations = [...text.matchAll(/(\S*)avdmanager create avd/g)];
            expect(invocations.length).toBeGreaterThan(0);
            for (const [, prefix] of invocations) {
                expect(prefix).toBe("$ANDROID_HOME/cmdline-tools/latest/bin/");
            }
            expect(text).toContain("Android SDK Command-line Tools");
            expect(text).toContain("x86_64");
        },
    );
});

describe("documented Node upgrade", () => {
    const docs = ["README.md", "docs/manual.html"];

    test.each(docs)("%s documented Node upgrade keeps agent-device installed", async (file) => {
        const raw = await readFile(path.join(repositoryRoot, file), "utf8");
        const text = raw
            .replace(/<[^>]+>/g, "")
            .replaceAll("&lt;", "<")
            .replaceAll("&gt;", ">")
            .replaceAll("&amp;", "&")
            .replaceAll("`", "")
            .replace(/\s+/g, " ");
        const note = text.slice(text.indexOf("agent-device needs Node 22.12+"));
        expect(note).toContain("nvm install --lts");
        const keepsCli =
            /--reinstall-packages-from/.test(note) ||
            /(re-?install|npm install -g)[^.]{0,40}agent-device/i.test(note) ||
            /(upgrade|update|check)[^.]{0,40}Node[^.]{0,40}before[^.]{0,40}(installer|chezmoi apply)/i.test(
                note,
            );
        expect(keepsCli).toBe(true);
    });

    test.each(docs)(
        "%s documented Node upgrade tells how to install a missing agent-device",
        async (file) => {
            const raw = await readFile(path.join(repositoryRoot, file), "utf8");
            const text = raw
                .replace(/<[^>]+>/g, "")
                .replaceAll("&lt;", "<")
                .replaceAll("&gt;", ">")
                .replaceAll("&amp;", "&")
                .replaceAll("`", "")
                .replace(/\s+/g, " ");
            const note = text.slice(text.indexOf("agent-device needs Node 22.12+"));
            const sentences = note
                .split(/(?<=\.)\s/)
                .slice(0, 4)
                .join(" ");
            expect(sentences).toMatch(
                /npm install -g[^.]{0,40}agent-device|agent-device[^.]{0,40}npm install -g/i,
            );
            expect(sentences).toMatch(/pin|AGENT_DEVICE_SPEC/i);
        },
    );
});
