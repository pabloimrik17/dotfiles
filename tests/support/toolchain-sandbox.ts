import { expect } from "bun:test";
import { chmod, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { installerTemplate, renderTemplate } from "./render-template";

export const repositoryRoot = path.resolve(import.meta.dir, "../..");
export const temporaryDirectories: string[] = [];

export async function cleanupTemporaryDirectories() {
    await Promise.all(
        temporaryDirectories
            .splice(0)
            .map((directory) => rm(directory, { recursive: true, force: true })),
    );
}

export function run(command: string[], env?: Record<string, string>) {
    const result = Bun.spawnSync(command, {
        cwd: repositoryRoot,
        env: env ? { ...process.env, ...env } : undefined,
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

// A null machine type renders from a config that has none.
export function render(
    os: string,
    arch = "arm64",
    machineType: string | null = "personal",
): string {
    const key = `${os}|${arch}|${machineType}`;
    const cached = renders.get(key);
    if (cached !== undefined) return cached;
    const data: Record<string, unknown> = { chezmoi: { os, arch, destDir: "/home/test" } };
    if (machineType !== null) data.machineType = machineType;
    const rendered = renderTemplate(installerTemplate, data);
    renders.set(key, rendered);
    return rendered;
}

export const groupSix = "# Group 6: NVM + pinned Node";
export const pnpmGroup = "# Group 6.25: pnpm";

export function darwinSection(from: string, to: string): string {
    const rendered = render("darwin");
    const start = rendered.indexOf(from);
    const end = rendered.indexOf(to, start);
    expect(start, from).toBeGreaterThan(-1);
    expect(end, to).toBeGreaterThan(start);
    return rendered.slice(start, end);
}

// The script's own helpers, from its error count to its first group. They include the
// real confirm, which reads /dev/tty: define stand-ins after them.
export const scriptHelpers = () => darwinSection("ERRORS=0", "AGENT_DEVICE_SPEC=");

// Runs a command without the variables that point agent tools at state outside HOME.
export const withoutHostState = (command: string[]) => [
    "/usr/bin/env",
    ...[
        "XDG_STATE_HOME",
        "XDG_CONFIG_HOME",
        "XDG_DATA_HOME",
        "XDG_CACHE_HOME",
        "CLAUDE_CONFIG_DIR",
        "CODEX_HOME",
    ].flatMap((name) => ["-u", name]),
    ...command,
];

export type Sandbox = {
    root: string;
    home: string;
    bin: string;
    tools: string;
    nvmDir: string;
    log: string;
};

// Not /usr/bin: a host Node there would answer `command -v node`.
const systemTools = ["cat", "chmod", "mkdir", "mktemp", "readlink", "rm"];

export async function toolchainSandbox(): Promise<Sandbox> {
    const root = await mkdtemp(path.join(tmpdir(), "install-script-toolchain-"));
    temporaryDirectories.push(root);
    const sandbox = {
        root,
        home: path.join(root, "home"),
        bin: path.join(root, "bin"),
        tools: path.join(root, "tools"),
        nvmDir: path.join(root, "home", ".nvm"),
        log: path.join(root, "calls.log"),
    };
    await Promise.all([sandbox.home, sandbox.bin, sandbox.tools].map((dir) => mkdir(dir)));
    for (const tool of systemTools) {
        const found = Bun.which(tool);
        expect(found, `${tool} on PATH`).toBeTruthy();
        await symlink(found!, path.join(sandbox.tools, tool));
    }
    return sandbox;
}

export async function executable(file: string, body: string) {
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, `#!/bin/sh\n${body}\n`);
    await chmod(file, 0o755);
}

export async function nodeVersion(
    sandbox: Sandbox,
    version: string,
    links: Record<string, string> = {},
) {
    const bin = path.join(sandbox.nvmDir, "versions/node", version, "bin");
    await executable(path.join(bin, "node"), `echo ${version}`);
    await Promise.all(
        Object.entries(links).map(([name, target]) => symlink(target, path.join(bin, name))),
    );
    return bin;
}

type SectionEnv = Record<string, string | null>;

// `defaults` layers over the base sandbox variables; a null value unsets the variable.
export function sectionRunner(defaults: (sandbox: Sandbox) => SectionEnv) {
    return async function runSection(sandbox: Sandbox, section: string, env: SectionEnv = {}) {
        const script = path.join(sandbox.root, "section.sh");
        await writeFile(
            script,
            `ERRORS=0
info() { printf 'INFO: %s\\n' "$*"; }
warn() { printf 'WARN: %s\\n' "$*"; }
error() { printf 'ERROR: %s\\n' "$*"; ERRORS=$((ERRORS + 1)); }
confirm() { printf 'CONFIRM: %s\\n' "$1"; [ "$CONFIRM_REPLY" = y ]; }
${section}
printf 'ERROR_COUNT=%s\\n' "$ERRORS"
`,
        );
        const variables: SectionEnv = {
            HOME: sandbox.home,
            PATH: `${sandbox.bin}:${sandbox.tools}`,
            NVM_DIR: sandbox.nvmDir,
            ...defaults(sandbox),
            CALL_LOG: sandbox.log,
            CONFIRM_REPLY: "n",
            ...env,
        };
        const unset = Object.keys(variables).filter((name) => variables[name] === null);
        const result = run(
            ["/usr/bin/env", ...unset.flatMap((name) => ["-u", name]), "/bin/bash", script],
            Object.fromEntries(
                Object.entries(variables).filter(
                    (entry): entry is [string, string] => entry[1] !== null,
                ),
            ),
        );
        expect(result.exitCode, result.stderr).toBe(0);
        return {
            output: result.stdout,
            stderr: result.stderr,
            calls: await readFile(sandbox.log, "utf8").catch(() => ""),
        };
    };
}

export const runSection = sectionRunner(() => ({
    NVM_BIN: null,
    NVM_INC: null,
    NVM_CD_FLAGS: null,
}));

export const nodePin = "26.13.1";
export const nvmGroup = () => darwinSection(groupSix, pnpmGroup);

export async function nodeAlias(sandbox: Sandbox, value: string) {
    await mkdir(path.join(sandbox.nvmDir, "alias"), { recursive: true });
    await writeFile(path.join(sandbox.nvmDir, "alias/default"), `${value}\n`);
}

export const readAlias = (sandbox: Sandbox) =>
    readFile(path.join(sandbox.nvmDir, "alias/default"), "utf8").catch(() => null);
