import { afterEach, describe, expect, test } from "bun:test";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

const repositoryRoot = path.resolve(import.meta.dir, "..");
const settings = path.join(repositoryRoot, "dot_claude", "modify_settings.json.tmpl");
const temporaryDirectories: string[] = [];
const MODEL = "claude-opus-5-5";

afterEach(async () => {
    await Promise.all(
        temporaryDirectories.splice(0).map((root) => rm(root, { recursive: true, force: true })),
    );
});

function run(command: string[], input?: string) {
    const result = Bun.spawnSync(command, {
        cwd: repositoryRoot,
        stdin: input === undefined ? "ignore" : Buffer.from(input),
        stdout: "pipe",
        stderr: "pipe",
    });
    return {
        exitCode: result.exitCode,
        stdout: result.stdout.toString(),
        stderr: result.stderr.toString(),
    };
}

type MachineType = "personal" | "work" | undefined;

const machineTypes: MachineType[] = ["personal", "work", undefined];

function render(machineType: MachineType) {
    const data: Record<string, unknown> = {
        chezmoi: { os: "darwin", arch: "arm64", homeDir: "/home/test", destDir: "/home/test" },
    };
    if (machineType !== undefined) data.machineType = machineType;
    const result = run([
        "chezmoi",
        "execute-template",
        "--config",
        "/dev/null",
        "--config-format",
        "toml",
        "--override-data",
        JSON.stringify(data),
        "--file",
        settings,
    ]);
    expect(result.exitCode, result.stderr).toBe(0);
    return result.stdout;
}

async function merge(machineType: MachineType, live: unknown = {}) {
    const directory = await mkdtemp(path.join(tmpdir(), "auto-compact-"));
    temporaryDirectories.push(directory);
    const script = path.join(directory, "modify_settings.sh");
    await writeFile(script, render(machineType), { mode: 0o755 });
    const input = typeof live === "string" ? live : JSON.stringify(live);
    const result = run(["/bin/sh", script], input);
    expect(result.exitCode, result.stderr).toBe(0);
    return { text: result.stdout, json: JSON.parse(result.stdout) };
}

describe("autoCompactWindow key", () => {
    test.each(machineTypes)("%p: empty live file gets integer 500000", async (type) => {
        const { json } = await merge(type);
        expect(typeof json.autoCompactWindow).toBe("number");
        expect(Number.isInteger(json.autoCompactWindow)).toBe(true);
        expect(json.autoCompactWindow).toBe(500000);
    });

    test.each(machineTypes)("%p: divergent live value is replaced", async (type) => {
        const { json } = await merge(type, { autoCompactWindow: 1000000 });
        expect(json.autoCompactWindow).toBe(500000);
    });

    test.each(machineTypes)("%p: output fed back in is byte-identical", async (type) => {
        const first = await merge(type);
        const second = await merge(type, first.text);
        expect(second.text).toBe(first.text);
    });

    test.each(machineTypes)("%p: per-model window and effort survive", async (type) => {
        const override = { autoCompactWindow: 1000000, effortLevel: "xhigh" };
        const { json } = await merge(type, { modelSettings: { [MODEL]: override } });
        expect(json.modelSettings[MODEL]).toEqual(override);
        expect(json.autoCompactWindow).toBe(500000);
    });
});
