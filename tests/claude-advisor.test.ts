import { afterEach, describe, expect, test } from "bun:test";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

const repositoryRoot = path.resolve(import.meta.dir, "..");
const settings = path.join(repositoryRoot, "dot_claude", "modify_settings.json.tmpl");
const temporaryDirectories: string[] = [];
const CODE_MODE = "CLAUDE_CODE_EXPERIMENTAL_CODE_MODE";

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

type MachineType = "personal" | "work" | "server" | undefined;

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
    const directory = await mkdtemp(path.join(tmpdir(), "advisor-"));
    temporaryDirectories.push(directory);
    const script = path.join(directory, "modify_settings.sh");
    await writeFile(script, render(machineType), { mode: 0o755 });
    const input = typeof live === "string" ? live : JSON.stringify(live);
    const result = run(["/bin/sh", script], input);
    expect(result.exitCode, result.stderr).toBe(0);
    return { text: result.stdout, json: JSON.parse(result.stdout) };
}

describe("advisorModel per machine type", () => {
    test.each<[MachineType, string]>([
        ["work", "fable"],
        ["personal", "opus"],
        ["server", "opus"],
        [undefined, "opus"],
    ])("%p renders %s on an empty live file", async (type, expected) => {
        const { json } = await merge(type);
        expect(json.advisorModel).toBe(expected);
    });

    test("the unset fixture really omits machineType (Code Mode key absent)", async () => {
        const { json } = await merge(undefined);
        expect(json.env).not.toHaveProperty(CODE_MODE);
        expect((await merge("personal")).json.env[CODE_MODE]).toBe("1");
    });

    test("a model picked with /advisor is overwritten on personal", async () => {
        const { json } = await merge("personal", { advisorModel: "sonnet", theme: "dark" });
        expect(json.advisorModel).toBe("opus");
        expect(json.theme).toBe("dark");
    });

    test("a model picked with /advisor is overwritten on work", async () => {
        const { json } = await merge("work", { advisorModel: "opus" });
        expect(json.advisorModel).toBe("fable");
    });

    test("/advisor off is undone on work, unmanaged key survives", async () => {
        const { json } = await merge("work", { theme: "dark" });
        expect(json.advisorModel).toBe("fable");
        expect(json.theme).toBe("dark");
    });

    test("an existing advisorModel keeps its position", async () => {
        const { json } = await merge("personal", { advisorModel: "sonnet", theme: "dark" });
        const keys = Object.keys(json);
        expect(keys.indexOf("advisorModel")).toBeLessThan(keys.indexOf("theme"));
    });

    test.each<MachineType>(["personal", "work", undefined])(
        "output fed back in is byte-identical on %p",
        async (type) => {
            const first = await merge(type);
            const second = await merge(type, first.text);
            expect(second.text).toBe(first.text);
        },
    );
});

describe("advisor documentation", () => {
    test("states that an apply without uv leaves the settings alone", async () => {
        const manual = await readFile(path.join(repositoryRoot, "docs", "manual.html"), "utf8");
        const entry = manual.match(/<h3 id="advisor">([\s\S]*?)<h3/)?.[1];

        expect(entry?.replace(/\s+/g, " ")).toContain(
            "without <code>uv</code> on PATH leaves the file as it is",
        );
    });
});
