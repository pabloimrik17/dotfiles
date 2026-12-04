import { afterEach, describe, expect, test } from "bun:test";
import { chmod, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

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
        output: result.stdout.toString() + result.stderr.toString(),
    };
}

function render(): string {
    const result = run(
        [
            "chezmoi",
            "execute-template",
            "--config",
            "/dev/null",
            "--config-format",
            "toml",
            "--override-data",
            JSON.stringify({
                machineType: "personal",
                chezmoi: { os: "darwin", arch: "arm64", destDir: "/home/test" },
            }),
            "--file",
            installerTemplate,
        ],
        { ...process.env } as Record<string, string>,
    );
    expect(result.exitCode, result.output).toBe(0);
    return result.output;
}

function between(rendered: string, from: string, to: string): string {
    const start = rendered.indexOf(from);
    const end = rendered.indexOf(to);
    expect(start, `missing ${from}`).toBeGreaterThan(-1);
    expect(end, `missing ${to}`).toBeGreaterThan(start);
    return rendered.slice(start, end);
}

// Runs the Xcode group alone with the real warn helper and a stub xcode-select.
async function xcodeWarning(xcodePath: string): Promise<boolean> {
    const rendered = render();
    const helpers = between(rendered, "info() {", "run_claude_step() {");
    const group = between(rendered, "# Group 6.8: Xcode", "# Group 7: Plannotator");
    const root = await mkdtemp(path.join(tmpdir(), "xcode-bundle-"));
    temporaryDirectories.push(root);
    const bin = path.join(root, "bin");
    await mkdir(bin);
    await writeFile(path.join(bin, "xcode-select"), '#!/bin/sh\necho "$XCODE_PATH"\n');
    await chmod(path.join(bin, "xcode-select"), 0o755);
    const script = path.join(root, "group.sh");
    await writeFile(script, ["ERRORS=0", helpers, group].join("\n"));
    const result = run(["/bin/bash", script], {
        PATH: `${bin}:/usr/bin:/bin`,
        XCODE_PATH: xcodePath,
    });
    return result.output.includes("sudo xcode-select -s");
}

describe("Xcode selection: the .app bundle name must start with Xcode", () => {
    test("a non-Xcode bundle nested under an Xcode directory warns", async () => {
        expect(await xcodeWarning("/opt/Xcode/Tools.app/Contents/Developer")).toBe(true);
    });

    test.each([
        "/Applications/Xcode.app/Contents/Developer",
        "/Applications/Xcode-beta.app/Contents/Developer",
    ])("%s prints no warning", async (xcodePath) => {
        expect(await xcodeWarning(xcodePath)).toBe(false);
    });
});
