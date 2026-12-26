import { afterEach, describe, expect, test } from "bun:test";
import {
    chmod,
    mkdir,
    mkdtemp,
    readdir,
    readFile,
    realpath,
    rm,
    stat,
    writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

const shim = path.resolve(import.meta.dir, "..", "dot_local", "bin", "shims", "executable_claude");
const temporaryDirectories: string[] = [];

const reviewCommands = ["/autonomous:review-team", "/review-team"];

interface ShimHarness {
    root: string;
    home: string;
    worktree: string;
    capture: string;
    pathCapture: string;
    stateRoot: string;
    nvmDir: string;
    env: NodeJS.ProcessEnv;
}

afterEach(async () => {
    await Promise.all(
        temporaryDirectories
            .splice(0)
            .map((directory) => rm(directory, { recursive: true, force: true })),
    );
});

async function setup(): Promise<ShimHarness> {
    const root = await mkdtemp(path.join(tmpdir(), "claude-shim-test-"));
    temporaryDirectories.push(root);
    const home = path.join(root, "home");
    const worktree = path.join(root, "worktree");
    const realBin = path.join(home, ".local", "bin");
    const stateRoot = path.join(root, "state", "ghd-aoe");
    const nvmDir = path.join(root, "nvm");
    const capture = path.join(root, "args.bin");
    const pathCapture = path.join(root, "path.txt");
    await Promise.all([
        mkdir(realBin, { recursive: true }),
        mkdir(worktree, { recursive: true }),
        mkdir(path.join(stateRoot, "reviews"), { recursive: true }),
        mkdir(nvmDir, { recursive: true }),
    ]);
    const realClaude = path.join(realBin, "claude");
    await writeFile(
        realClaude,
        [
            "#!/bin/sh",
            ': > "$CAPTURE"',
            'for argument in "$@"; do',
            '  printf "%s\\0" "$argument" >>"$CAPTURE"',
            "done",
            'printf "%s" "$PATH" >"$PATH_CAPTURE"',
            'exit "$CLAUDE_EXIT_CODE"',
            "",
        ].join("\n"),
    );
    await chmod(realClaude, 0o755);
    return {
        root,
        home,
        worktree,
        capture,
        pathCapture,
        stateRoot,
        nvmDir,
        env: {
            ...process.env,
            HOME: home,
            NVM_DIR: nvmDir,
            GHD_AOE_STATE_HOME: stateRoot,
            CAPTURE: capture,
            PATH_CAPTURE: pathCapture,
            CLAUDE_EXIT_CODE: "0",
            AOE_PROFILE: "",
            AOE_INSTANCE_ID: "",
        },
    };
}

async function marker(
    harness: ShimHarness,
    values: {
        profile?: string;
        instanceId?: string;
        worktree?: string;
        reviewRef?: string;
        launchState?: string;
    } = {},
): Promise<void> {
    const instanceId = values.instanceId || "session-1";
    await writeFile(
        path.join(harness.stateRoot, "reviews", instanceId + ".json"),
        JSON.stringify({
            version: 1,
            profile: values.profile || "main",
            instanceId,
            worktree: values.worktree || (await realpath(harness.worktree)),
            reviewRef: values.reviewRef || "owner/repo#123",
            launchState: values.launchState || "started",
        }),
    );
}

async function readMarker(harness: ShimHarness): Promise<Record<string, unknown>> {
    return JSON.parse(
        await readFile(path.join(harness.stateRoot, "reviews", "session-1.json"), "utf8"),
    );
}

async function runShim(
    harness: ShimHarness,
    args: string[],
    env: NodeJS.ProcessEnv = harness.env,
): Promise<{ exitCode: number; stderr: string; args: string[]; delegatedPath?: string }> {
    const child = Bun.spawn(["/bin/sh", shim, ...args], {
        cwd: harness.worktree,
        env,
        stdout: "pipe",
        stderr: "pipe",
    });
    const [exitCode, stderr] = await Promise.all([
        child.exited,
        new Response(child.stderr).text(),
        new Response(child.stdout).text(),
    ]);
    let captured: string[] = [];
    if (await Bun.file(harness.capture).exists()) {
        const bytes = new Uint8Array(await Bun.file(harness.capture).arrayBuffer());
        captured = new TextDecoder()
            .decode(bytes)
            .split("\0")
            .filter((value) => value !== "");
    }
    return {
        exitCode,
        stderr,
        args: captured,
        delegatedPath: (await Bun.file(harness.pathCapture).exists())
            ? await readFile(harness.pathCapture, "utf8")
            : undefined,
    };
}

describe("Claude launch shim", () => {
    test("preserves unmanaged arguments and real Claude exit status", async () => {
        const harness = await setup();
        const result = await runShim(
            harness,
            ["plain", "argument with spaces", "quote'argument", "--resume", "conversation"],
            { ...harness.env, CLAUDE_EXIT_CODE: "23" },
        );
        expect(result.exitCode).toBe(23);
        expect(result.args).toEqual([
            "plain",
            "argument with spaces",
            "quote'argument",
            "--resume",
            "conversation",
        ]);
    });

    test.each(reviewCommands)(
        "keeps the %s bootstrap on a genuine first managed launch",
        async (command) => {
            const harness = await setup();
            const session = ["--session-id", "00000000-0000-4000-8000-000000000001"];
            for (const bootstrap of [[command, "owner/repo#123"], [command + " owner/repo#123"]]) {
                await marker(harness, { launchState: "registered" });
                const args = [...bootstrap, ...session];
                const result = await runShim(harness, args, {
                    ...harness.env,
                    AOE_PROFILE: "main",
                    AOE_INSTANCE_ID: "session-1",
                });
                expect(result.exitCode).toBe(0);
                expect(result.args).toEqual(args);
            }
        },
    );

    test.each(reviewCommands)(
        "removes only the separate %s bootstrap pair on resume",
        async (command) => {
            const harness = await setup();
            await marker(harness);
            const result = await runShim(
                harness,
                [
                    command,
                    "owner/repo#123",
                    "--resume",
                    "conversation",
                    "--name",
                    "argument with spaces",
                    "quote'argument",
                ],
                { ...harness.env, AOE_PROFILE: "main", AOE_INSTANCE_ID: "session-1" },
            );
            expect(result.exitCode).toBe(0);
            expect(result.args).toEqual([
                "--resume",
                "conversation",
                "--name",
                "argument with spaces",
                "quote'argument",
            ]);
        },
    );

    test.each(reviewCommands)(
        "removes the combined %s bootstrap argument on resume",
        async (command) => {
            const harness = await setup();
            await marker(harness);
            const result = await runShim(
                harness,
                [command + " owner/repo#123", "--resume", "conversation", "other"],
                { ...harness.env, AOE_PROFILE: "main", AOE_INSTANCE_ID: "session-1" },
            );
            expect(result.args).toEqual(["--resume", "conversation", "other"]);
        },
    );

    test.each(reviewCommands)(
        "leaves every argument unchanged for a mismatched %s reference",
        async (command) => {
            const harness = await setup();
            await marker(harness);
            for (const bootstrap of [
                [command, "owner/repo#1234"],
                [command + " owner/repo#1234"],
            ]) {
                const args = [...bootstrap, "--resume", "conversation"];
                const result = await runShim(harness, args, {
                    ...harness.env,
                    AOE_PROFILE: "main",
                    AOE_INSTANCE_ID: "session-1",
                });
                expect(result.args).toEqual(args);
            }
        },
    );

    test("leaves mismatched profile and worktree launches untouched", async () => {
        const harness = await setup();
        await marker(harness);
        const args = ["/review-team", "owner/repo#123", "--resume", "conversation"];
        const wrongProfile = await runShim(harness, args, {
            ...harness.env,
            AOE_PROFILE: "other",
            AOE_INSTANCE_ID: "session-1",
        });
        expect(wrongProfile.args).toEqual(args);

        await marker(harness, { worktree: path.join(harness.root, "other") });
        const wrongWorktree = await runShim(harness, args, {
            ...harness.env,
            AOE_PROFILE: "main",
            AOE_INSTANCE_ID: "session-1",
        });
        expect(wrongWorktree.args).toEqual(args);
    });

    test("rejects a fresh session for a previously started review", async () => {
        const harness = await setup();
        await marker(harness);
        const result = await runShim(
            harness,
            ["/review-team", "owner/repo#123", "--session-id", "fresh"],
            { ...harness.env, AOE_PROFILE: "main", AOE_INSTANCE_ID: "session-1" },
        );
        expect(result.exitCode).toBe(65);
        expect(result.stderr).toContain("AoE supplied a fresh session");
        expect(await Bun.file(harness.capture).exists()).toBe(false);
    });

    test.each(reviewCommands)(
        "rejects %s without a conversation for a previously started review",
        async (command) => {
            const harness = await setup();
            await marker(harness);
            for (const bootstrap of [[command, "owner/repo#123"], [command + " owner/repo#123"]]) {
                const result = await runShim(harness, bootstrap, {
                    ...harness.env,
                    AOE_PROFILE: "main",
                    AOE_INSTANCE_ID: "session-1",
                });
                expect(result.exitCode).toBe(65);
                expect(result.stderr).toContain("cannot resume managed review");
                expect(await Bun.file(harness.capture).exists()).toBe(false);
            }
        },
    );

    test("marks a review started on its first launch and rejects a second one", async () => {
        const harness = await setup();
        await marker(harness, { launchState: "registered" });
        const before = await readMarker(harness);
        const args = ["/autonomous:review-team owner/repo#123", "--session-id", "conversation"];
        const env = { ...harness.env, AOE_PROFILE: "main", AOE_INSTANCE_ID: "session-1" };
        const first = await runShim(harness, args, env);
        expect(first.exitCode).toBe(0);
        expect(first.args).toEqual(args);
        expect(await readMarker(harness)).toEqual({ ...before, launchState: "started" });
        const reviews = path.join(harness.stateRoot, "reviews");
        expect(await readdir(reviews)).toEqual(["session-1.json"]);
        expect((await stat(path.join(reviews, "session-1.json"))).mode & 0o777).toBe(0o600);

        await rm(harness.capture);
        expect((await runShim(harness, args, env)).exitCode).toBe(65);
        expect(await Bun.file(harness.capture).exists()).toBe(false);
    });

    test.each(["the directory is read-only", "the rename fails"])(
        "launches a review whose marker cannot be written because %s",
        async (scenario) => {
            const harness = await setup();
            await marker(harness, { launchState: "registered" });
            const before = await readMarker(harness);
            const reviews = path.join(harness.stateRoot, "reviews");
            const bin = path.join(harness.root, "bin");
            const attempted = path.join(harness.root, "mv-called");
            await mkdir(bin);
            if (scenario === "the rename fails") {
                await writeFile(path.join(bin, "mv"), '#!/bin/sh\n: >"$MV_CALLED"\nexit 1\n');
                await chmod(path.join(bin, "mv"), 0o755);
            } else {
                await chmod(reviews, 0o500);
            }
            const args = ["/autonomous:review-team owner/repo#123"];
            const result = await runShim(harness, args, {
                ...harness.env,
                PATH: bin + path.delimiter + harness.env.PATH,
                MV_CALLED: attempted,
                AOE_PROFILE: "main",
                AOE_INSTANCE_ID: "session-1",
            });
            await chmod(reviews, 0o700);
            expect(result.exitCode).toBe(0);
            expect(result.stderr).toBe("");
            expect(result.args).toEqual(args);
            expect(await Bun.file(attempted).exists()).toBe(scenario === "the rename fails");
            expect(await readMarker(harness)).toEqual(before);
            expect(await readdir(reviews)).toEqual(["session-1.json"]);
        },
    );

    test("leaves the marker alone unless the launch is the review's first", async () => {
        const harness = await setup();
        await marker(harness, { launchState: "registered" });
        const before = await readMarker(harness);
        const instruction = "/autonomous:review-team owner/repo#123";
        const managed = { AOE_PROFILE: "main", AOE_INSTANCE_ID: "session-1" };
        for (const [args, identity] of [
            [["-p", "write a commit message"], managed],
            [[instruction, "--resume", "conversation"], managed],
            [["/autonomous:review-team owner/repo#1234"], managed],
            [[instruction], { ...managed, AOE_PROFILE: "other" }],
            [[instruction], {}],
        ] as const) {
            const result = await runShim(harness, [...args], { ...harness.env, ...identity });
            expect(result.exitCode).toBe(0);
            expect(await readMarker(harness)).toEqual(before);
        }

        await rm(path.join(harness.home, ".local", "bin", "claude"));
        const missing = await runShim(harness, [instruction], { ...harness.env, ...managed });
        expect(missing.exitCode).toBe(127);
        expect(await readMarker(harness)).toEqual(before);
    });

    test("lets a started review run claude for its own work", async () => {
        const harness = await setup();
        await marker(harness);
        const args = ["-p", "write a commit message"];
        const result = await runShim(harness, args, {
            ...harness.env,
            AOE_PROFILE: "main",
            AOE_INSTANCE_ID: "session-1",
        });
        expect(result.exitCode).toBe(0);
        expect(result.args).toEqual(args);
    });

    test("keeps non-Node PATH and activates an installed project Node", async () => {
        const harness = await setup();
        const ambient = harness.env.PATH!;
        const nonNode = await runShim(harness, ["plain"]);
        expect(nonNode.delegatedPath).toBe(ambient);

        await writeFile(path.join(harness.worktree, ".nvmrc"), "20\n");
        const nodeBin = path.join(harness.nvmDir, "versions", "node", "v20.12.0", "bin");
        await mkdir(nodeBin, { recursive: true });
        const nodeProject = await runShim(harness, ["plain"]);
        expect(nodeProject.delegatedPath?.startsWith(nodeBin + path.delimiter)).toBe(true);
    });
});
