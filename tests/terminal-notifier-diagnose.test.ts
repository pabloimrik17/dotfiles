import { afterEach, beforeAll, expect, test } from "bun:test";
import { chmod, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { renderTemplate } from "./support/render-template";

const repositoryRoot = path.resolve(import.meta.dir, "..");
const diagnoseTemplate = path.join(
    repositoryRoot,
    "run_onchange_after_terminal-notifier-diagnose.sh.tmpl",
);
const SYSTEM_PATH = "/usr/bin:/bin";
const temporaryDirectories: string[] = [];

afterEach(async () => {
    await Promise.all(
        temporaryDirectories
            .splice(0)
            .map((directory) => rm(directory, { recursive: true, force: true })),
    );
});

// The absent case relies on PATH holding no real terminal-notifier, and no case
// may reach the installed one.
beforeAll(() => {
    expect(Bun.which("terminal-notifier", { PATH: SYSTEM_PATH })).toBeNull();
});

interface Stub {
    version: string;
    versionStatus?: number;
    diagnoseStatus?: number;
}

async function runCheck(stub?: Stub) {
    const root = await mkdtemp(path.join(tmpdir(), "terminal-notifier-diagnose-"));
    temporaryDirectories.push(root);
    const bin = path.join(root, "bin");
    const calls = path.join(root, "calls.log");
    await mkdir(bin);

    if (stub) {
        const executable = path.join(bin, "terminal-notifier");
        await writeFile(
            executable,
            [
                "#!/bin/sh",
                `echo "$*" >> '${calls}'`,
                'case "$1" in',
                `    -version) echo "terminal-notifier ${stub.version}."; exit ${stub.versionStatus ?? 0} ;;`,
                "    -diagnose)",
                '        echo "terminal-notifier diagnostics on stdout"',
                '        echo "Problems found on stderr" >&2',
                `        exit ${stub.diagnoseStatus ?? 0}`,
                "        ;;",
                "esac",
                "exit 1",
                "",
            ].join("\n"),
        );
        await chmod(executable, 0o755);
    }

    const script = path.join(root, "check.sh");
    await writeFile(script, renderTemplate(diagnoseTemplate, { chezmoi: { os: "darwin" } }));
    const result = Bun.spawnSync(["/bin/bash", script], {
        cwd: root,
        env: { PATH: `${bin}:${SYSTEM_PATH}`, HOME: root },
        stdin: "ignore",
        stdout: "pipe",
        stderr: "pipe",
    });

    return {
        exitCode: result.exitCode,
        stdout: result.stdout.toString(),
        stderr: result.stderr.toString(),
        calls: (await readFile(calls, "utf8").catch(() => "")).split("\n").filter(Boolean),
    };
}

test("an authorized 3.x is silent", async () => {
    const run = await runCheck({ version: "3.1.0", diagnoseStatus: 0 });
    expect(run.exitCode).toBe(0);
    expect(run.calls).toEqual(["-version", "-diagnose"]);
    expect(run.stdout).toBe("");
    expect(run.stderr).toBe("");
});

test("exit 3 warns with System Settings > Notifications", async () => {
    const run = await runCheck({ version: "3.1.0", diagnoseStatus: 3 });
    expect(run.exitCode).toBe(0);
    expect(run.calls).toEqual(["-version", "-diagnose"]);
    expect(run.stdout).toBe("");
    expect(run.stderr).toStartWith("[dotfiles] WARNING: ");
    expect(run.stderr).toContain("System Settings > Notifications");
});

test("any other failure warns in one line with the status", async () => {
    const run = await runCheck({ version: "3.1.0", diagnoseStatus: 4 });
    expect(run.exitCode).toBe(0);
    expect(run.calls).toEqual(["-version", "-diagnose"]);
    expect(run.stdout).toBe("");
    const lines = run.stderr.split("\n").filter(Boolean);
    expect(lines).toHaveLength(1);
    expect(lines[0]).toStartWith("[dotfiles] WARNING: ");
    expect(lines[0]).toContain("exit status 4");
});

test.each([
    ["2.0.0", { version: "2.0.0", diagnoseStatus: 3 }],
    ["a failing -version", { version: "3.1.0", versionStatus: 1, diagnoseStatus: 3 }],
])("%s is skipped without running -diagnose", async (_label, stub) => {
    const run = await runCheck(stub);
    expect(run.exitCode).toBe(0);
    expect(run.calls).toEqual(["-version"]);
    expect(run.stdout).toBe("");
    expect(run.stderr).toBe("");
});

test("a missing terminal-notifier is skipped", async () => {
    const run = await runCheck();
    expect(run.exitCode).toBe(0);
    expect(run.calls).toEqual([]);
    expect(run.stdout).toBe("");
    expect(run.stderr).toBe("");
});

test("the Linux render is empty", () => {
    expect(renderTemplate(diagnoseTemplate, { chezmoi: { os: "linux" } }).trim()).toBe("");
});

test("the render carries the pinned terminal-notifier row, so a new pin runs the check again", async () => {
    expect(path.basename(diagnoseTemplate)).toStartWith("run_onchange_after_");
    const rows = await readFile(
        path.join(repositoryRoot, ".chezmoitemplates", "brew-versions"),
        "utf8",
    );
    const pinned = rows.match(/"terminal-notifier\|[^"]*"/)?.[0];
    expect(pinned).toBeDefined();
    const rendered = renderTemplate(diagnoseTemplate, { chezmoi: { os: "darwin" } });
    expect(rendered).toContain(`# Pinned: ${pinned}`);
});
