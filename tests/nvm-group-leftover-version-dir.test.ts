import { afterEach, expect, setDefaultTimeout, test } from "bun:test";
import {
    chmod,
    copyFile,
    mkdir,
    mkdtemp,
    readFile,
    rm,
    symlink,
    writeFile,
} from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import path from "node:path";
import { installerTemplate, renderTemplate } from "./support/render-template";

setDefaultTimeout(30_000);

const repositoryRoot = path.resolve(import.meta.dir, "..");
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

function render(os: string): string {
    return renderTemplate(installerTemplate, {
        chezmoi: { os, arch: "arm64", destDir: "/home/test" },
        machineType: "personal",
    });
}

const groupSix = "# Group 6: NVM + pinned Node";
const pnpmGroup = "# Group 6.25: pnpm";

function darwinSection(from: string, to: string): string {
    const rendered = render("darwin");
    const start = rendered.indexOf(from);
    const end = rendered.indexOf(to, start);
    expect(start, from).toBeGreaterThan(-1);
    expect(end, to).toBeGreaterThan(start);
    return rendered.slice(start, end);
}

type Sandbox = {
    root: string;
    home: string;
    bin: string;
    tools: string;
    nvmDir: string;
    log: string;
};

const systemTools = ["cat", "chmod", "mkdir", "mktemp", "readlink", "rm"];

async function toolchainSandbox(): Promise<Sandbox> {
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

async function executable(file: string, body: string) {
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, `#!/bin/sh\n${body}\n`);
    await chmod(file, 0o755);
}

async function nodeVersion(sandbox: Sandbox, version: string) {
    const bin = path.join(sandbox.nvmDir, "versions/node", version, "bin");
    await executable(path.join(bin, "node"), `echo ${version}`);
    return bin;
}

async function runSection(
    sandbox: Sandbox,
    section: string,
    env: Record<string, string | null> = {},
) {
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
    const variables: Record<string, string | null> = {
        HOME: sandbox.home,
        PATH: `${sandbox.bin}:${sandbox.tools}`,
        NVM_DIR: sandbox.nvmDir,
        NVM_BIN: null,
        NVM_INC: null,
        NVM_CD_FLAGS: null,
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
}

const nodePin = "26.13.1";
const nvmGroup = () => darwinSection(groupSix, pnpmGroup);

async function nodeAlias(sandbox: Sandbox, value: string) {
    await mkdir(path.join(sandbox.nvmDir, "alias"), { recursive: true });
    await writeFile(path.join(sandbox.nvmDir, "alias/default"), `${value}\n`);
}

const readAlias = (sandbox: Sandbox) =>
    readFile(path.join(sandbox.nvmDir, "alias/default"), "utf8").catch(() => null);

// The nvm installed on this machine (v0.39.7); its nvm_auto and nvm use match v0.40.4.
async function realNvm(sandbox: Sandbox) {
    await mkdir(sandbox.nvmDir, { recursive: true });
    await copyFile(path.join(homedir(), ".nvm/nvm.sh"), path.join(sandbox.nvmDir, "nvm.sh"));
}

const fullPath = (sandbox: Sandbox, ...first: string[]) =>
    [...first, sandbox.bin, sandbox.tools, "/usr/bin", "/bin"].join(":");

// nvm v0.40.4 nvm_install_binary_extract: mkdir -p "${VERSION_PATH}" (2282) runs before
// mv ... || return 1 (2290), and nothing removes VERSION_PATH on failure.
async function stubNvmLeavingDirectory(sandbox: Sandbox) {
    await mkdir(sandbox.nvmDir, { recursive: true });
    await writeFile(
        path.join(sandbox.nvmDir, "nvm.sh"),
        `nvm() {
  printf 'nvm %s\\n' "$*" >> "$CALL_LOG"
  case "$1" in
    install) mkdir -p "$NVM_DIR/versions/node/v$2"; return 1 ;;
    alias) mkdir -p "$NVM_DIR/alias" && printf '%s\\n' "$3" > "$NVM_DIR/alias/$2" ;;
  esac
}\n`,
    );
}

test("a failed install that leaves the version directory leaves the alias unchanged", async () => {
    const sandbox = await toolchainSandbox();
    await stubNvmLeavingDirectory(sandbox);
    await nodeVersion(sandbox, "v24.18.0");
    await nodeAlias(sandbox, "24.18.0");
    const result = await runSection(sandbox, nvmGroup(), { CONFIRM_REPLY: "y" });
    expect(result.output).toContain(`ERROR: Failed to install Node ${nodePin}`);
    expect(await readAlias(sandbox)).toBe("24.18.0\n");
});

test("a failed install that leaves the version directory is retried on the next run", async () => {
    const sandbox = await toolchainSandbox();
    await stubNvmLeavingDirectory(sandbox);
    await nodeVersion(sandbox, "v24.18.0");
    await nodeAlias(sandbox, "24.18.0");
    await runSection(sandbox, nvmGroup(), { CONFIRM_REPLY: "y" });
    const second = await runSection(sandbox, nvmGroup(), { CONFIRM_REPLY: "y" });
    expect(second.output).not.toContain("INFO: NVM/Node: 3/3 installed");
    expect(second.calls.split(`nvm install ${nodePin}\n`)).toHaveLength(3);
    expect(await readAlias(sandbox)).toBe("24.18.0\n");
});
