import { afterAll, afterEach, describe, expect, setDefaultTimeout, test } from "bun:test";
import { createHash } from "node:crypto";
import {
    chmod,
    cp,
    mkdir,
    mkdtemp,
    readFile,
    readdir,
    realpath,
    rm,
    stat,
    symlink,
    writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import {
    DEFAULT_COMMAND_TIMEOUT_MS,
    DEFAULT_INFERENCE_TIMEOUT_MS,
    WORKTREE_COMMAND_TIMEOUT_MS,
    fallbackNaming,
    humanizeRepository,
    inferNaming,
    normalizeTitle,
    parseCliArgs,
    runIntegration,
    runProcess,
} from "../dot_local/lib/ghd-aoe.ts";

const repositoryRoot = path.resolve(import.meta.dir, "..");
const helper = path.join(repositoryRoot, "dot_local", "bin", "executable_ghd-aoe");
const benchmark = path.join(import.meta.dir, "benchmarks", "ghd-aoe-haiku.ts");
const shim = path.join(repositoryRoot, "dot_local", "bin", "shims", "executable_claude");
const firstConversation = "00000000-0000-4000-8000-000000000001";
const fixtureCli = path.join(import.meta.dir, "fixtures", "ghd-aoe-cli.ts");
const temporaryDirectories: string[] = [];
setDefaultTimeout(15_000);
// Inherited GIT_DIR and its relatives would point the suite's Git commands at the caller's
// repository. Scrubbed here because runIntegration merges process.env into every env it is given.
for (const key of Object.keys(process.env)) {
    if (key.startsWith("GIT_")) delete process.env[key];
}

interface FixtureSession {
    id: string;
    title: string;
    path: string;
    group: string;
    profile: string;
    cmdOverride?: string;
    extraArgs?: string;
    agent_session_id?: string | null;
    state?: string;
    omitState?: boolean;
    archivedBeforeTrash?: boolean;
}

interface FixturePlugin {
    id: string;
    scope: string;
    enabled: boolean;
    projectPath?: string;
}

const autonomousPlugin: FixturePlugin = {
    id: "autonomous@daily-agentic-task-force",
    scope: "user",
    enabled: true,
};
const pluginInstallCommand = "claude plugin install autonomous@daily-agentic-task-force";

interface FixtureState {
    profile: string;
    worktree: string;
    metadata?: {
        title: string;
        body: string;
        headRefName: string;
        baseRefName?: string;
        url: string;
    };
    plugins?: FixturePlugin[];
    groups: Array<{ name: string; path: string; session_count: number; children: unknown[] }>;
    sessions: FixtureSession[];
    runtime: Array<{ session: string; state: string }>;
    starts?: number;
    legacyLaunches?: number;
    lastLaunchArgs?: string[];
    lastCommandOverride?: string;
    inference: {
        output?: string;
        stderr?: string;
        exitCode?: number;
        delayMs?: number;
    };
    lifecycle?: {
        noTransition?: "restore" | "unarchive";
        refresh?: "fail" | "missing" | "omit-state";
        refreshPending?: boolean;
        staleReads?: number;
        staleRemaining?: number;
    };
    failures: {
        wt?: boolean;
        gh?: boolean;
        add?: boolean;
        addAfterCreate?: boolean;
        start?: boolean;
        restore?: boolean;
        unarchive?: boolean;
    };
}

interface Harness {
    root: string;
    repo: string;
    worktree: string;
    fixturePath: string;
    logPath: string;
    bin: string;
    stateRoot: string;
    author: string;
    remote: string;
    env: NodeJS.ProcessEnv;
}

afterEach(async () => {
    await Promise.all(
        temporaryDirectories
            .splice(0)
            .map((directory) => rm(directory, { recursive: true, force: true })),
    );
});

function shellQuote(value: string): string {
    return "'" + value.replaceAll("'", "'\\''") + "'";
}

async function git({ env }: Pick<Harness, "env">, cwd: string, ...args: string[]): Promise<string> {
    const result = await runProcess("git", ["-C", cwd, ...args], { env });
    if (result.exitCode !== 0) throw new Error(`git ${args.join(" ")}: ${result.stderr}`);
    return result.stdout.trim();
}

async function commitFile(
    harness: Pick<Harness, "env">,
    cwd: string,
    file: string,
): Promise<string> {
    await writeFile(path.join(cwd, file), file + "\n");
    await git(harness, cwd, "add", file);
    await git(harness, cwd, "commit", "-qm", file);
    return await git(harness, cwd, "rev-parse", "HEAD");
}

async function pushPullRequest(harness: Pick<Harness, "env" | "author">): Promise<void> {
    await git(
        harness,
        harness.author,
        "push",
        "-q",
        "origin",
        "HEAD:refs/heads/feature/login-redirect",
        "HEAD:refs/pull/123/head",
    );
}

function gitEnvironment(root: string): NodeJS.ProcessEnv {
    return {
        ...process.env,
        GIT_CONFIG_GLOBAL: path.join(root, "gitconfig"),
        GIT_CONFIG_NOSYSTEM: "1",
        GIT_ALLOW_PROTOCOL: "file",
    };
}

async function writeGitConfig(root: string): Promise<void> {
    await writeFile(
        path.join(root, "gitconfig"),
        `[user]
    name = Test
    email = test@example.invalid
[init]
    defaultBranch = main
[url "${path.join(root, "github.com")}/"]
    insteadOf = https://github.com/
`,
    );
}

async function createRepositories(): Promise<string> {
    const root = await mkdtemp(path.join(tmpdir(), "ghd-aoe-repositories-"));
    const author = path.join(root, "author");
    const harness = { author, env: gitEnvironment(root) };
    const url = "https://github.com/owner/dotfiles.git";
    await writeGitConfig(root);
    await git(
        harness,
        root,
        "init",
        "-q",
        "--bare",
        path.join("github.com", "owner", "dotfiles.git"),
    );
    await git(harness, root, "init", "-q", author);
    await git(harness, author, "remote", "add", "origin", url);
    await commitFile(harness, author, "base.txt");
    await git(harness, author, "push", "-q", "origin", "main");
    await git(harness, author, "checkout", "-qb", "feature/login-redirect");
    await commitFile(harness, author, "login.txt");
    await pushPullRequest(harness);
    await git(harness, root, "clone", "-q", url, "clone");
    return root;
}

let repositories: Promise<string> | undefined;

afterAll(async () => {
    if (repositories) await rm(await repositories, { recursive: true, force: true });
});

async function setup(overrides: Partial<FixtureState> = {}): Promise<Harness> {
    const root = await mkdtemp(path.join(tmpdir(), "ghd-aoe-test-"));
    temporaryDirectories.push(root);
    const repo = path.join(root, "repository with 'quote");
    const worktree = path.join(root, 'worktree with "quote"');
    const bin = path.join(root, "bin");
    const home = path.join(root, "home");
    const stateRoot = path.join(root, "state", "ghd-aoe");
    const author = path.join(root, "author");
    const remote = path.join(root, "github.com", "owner", "dotfiles.git");
    await Promise.all([
        mkdir(bin, { recursive: true }),
        mkdir(path.join(home, ".local", "bin", "shims"), { recursive: true }),
    ]);
    for (const command of ["aoe", "gh", "wt", "claude"]) {
        const wrapper = path.join(bin, command);
        await writeFile(
            wrapper,
            "#!/bin/sh\nexec bun " + shellQuote(fixtureCli) + " " + shellQuote(command) + ' "$@"\n',
        );
        await chmod(wrapper, 0o755);
    }

    const fixturePath = path.join(root, "fixture.json");
    const logPath = path.join(root, "calls.jsonl");
    const base: FixtureState = {
        profile: "main",
        worktree,
        metadata: {
            title: "feat: Improve API login redirect",
            body: "Keeps authentication state while redirecting.",
            headRefName: "feature/login-redirect",
            baseRefName: "main",
            url: "https://github.com/owner/dotfiles/pull/123",
        },
        groups: [
            { name: "Dotfiles", path: "Dotfiles", session_count: 0, children: [] },
            { name: "Other", path: "Other", session_count: 0, children: [] },
        ],
        sessions: [],
        runtime: [],
        inference: { output: '{"group":"Dotfiles","title":"Improve API login redirect"}' },
        failures: {},
        ...overrides,
    };
    await writeFile(fixturePath, JSON.stringify(base, null, 2) + "\n");
    const env = {
        ...gitEnvironment(root),
        PATH: bin + path.delimiter + process.env.PATH,
        HOME: home,
        CLAUDE_CONFIG_DIR: path.join(home, ".claude"),
        GHD_AOE_STATE_HOME: stateRoot,
        GHD_AOE_CLAUDE_BIN: path.join(bin, "claude"),
        GHD_AOE_CLAUDE_SHIM: path.join(home, ".local", "bin", "shims", "claude"),
        GHD_AOE_FIXTURE: fixturePath,
        GHD_AOE_FIXTURE_LOG: logPath,
    };
    const harness = {
        root,
        repo,
        worktree,
        fixturePath,
        logPath,
        bin,
        stateRoot,
        author,
        remote,
        env,
    };
    repositories ??= createRepositories();
    const source = await repositories;
    await Promise.all([
        cp(path.join(source, "github.com"), path.join(root, "github.com"), { recursive: true }),
        cp(path.join(source, "author"), author, { recursive: true }),
        cp(path.join(source, "clone"), repo, { recursive: true }),
        writeGitConfig(root),
    ]);
    await git(harness, repo, "worktree", "add", "-q", worktree, "feature/login-redirect");
    return harness;
}

async function readFixture(harness: Harness): Promise<FixtureState> {
    return JSON.parse(await readFile(harness.fixturePath, "utf8")) as FixtureState;
}

async function writeFixture(harness: Harness, fixture: FixtureState): Promise<void> {
    await writeFile(harness.fixturePath, JSON.stringify(fixture, null, 2) + "\n");
}

function transcriptPath(harness: Harness, conversation: string): string {
    return path.join(
        harness.env.CLAUDE_CONFIG_DIR!,
        "projects",
        "fixture",
        conversation + ".jsonl",
    );
}

async function writeTranscript(harness: Harness, conversation: string): Promise<void> {
    const file = transcriptPath(harness, conversation);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, "{}\n");
}

async function markerState(harness: Harness): Promise<string> {
    const marker = path.join(harness.stateRoot, "reviews", "session-1.json");
    return JSON.parse(await readFile(marker, "utf8")).launchState;
}

async function calls(
    harness: Harness,
): Promise<Array<{ command: string; args: string[]; cwd: string; thinking?: string }>> {
    try {
        return (await readFile(harness.logPath, "utf8"))
            .trim()
            .split("\n")
            .filter(Boolean)
            .map((line) => JSON.parse(line));
    } catch {
        return [];
    }
}

async function run(
    harness: Harness,
    modality: "normal" | "review" = "normal",
    extraArgs: string[] = [],
): Promise<{ exitCode: number; stdout: string; stderr: string }> {
    const child = Bun.spawn(
        [
            "bun",
            helper,
            "--repo-path",
            harness.repo,
            "--repo",
            "owner/dotfiles",
            "--pr",
            "123",
            "--mode",
            modality,
            ...extraArgs,
        ],
        { env: harness.env, stdout: "pipe", stderr: "pipe" },
    );
    const [exitCode, stdout, stderr] = await Promise.all([
        child.exited,
        new Response(child.stdout).text(),
        new Response(child.stderr).text(),
    ]);
    return { exitCode, stdout, stderr };
}

async function launchReview<T>(
    harness: Harness,
    inspectAtStart: () => Promise<T>,
): Promise<T | undefined> {
    let inspected: T | undefined;
    await runIntegration(
        {
            repoPath: harness.repo,
            repository: "owner/dotfiles",
            prNumber: 123,
            modality: "review",
        },
        {
            env: harness.env,
            runner: async (command, args, options) => {
                if (command === "aoe" && args.includes("start")) inspected = await inspectAtStart();
                return await runProcess(command, args, options);
            },
        },
    );
    return inspected;
}

async function runFixtureCommand(
    harness: Harness,
    command: string,
    args: string[],
): Promise<{ exitCode: number; stdout: string; stderr: string }> {
    const child = Bun.spawn([path.join(harness.bin, command), ...args], {
        env: harness.env,
        stdout: "pipe",
        stderr: "pipe",
    });
    const [exitCode, stdout, stderr] = await Promise.all([
        child.exited,
        new Response(child.stdout).text(),
        new Response(child.stderr).text(),
    ]);
    return { exitCode, stdout, stderr };
}

describe("CLI contract and isolated handoff", () => {
    test("keeps its repositories apart from one named by inherited Git variables", async () => {
        const victim = await setup();
        const gitDir = path.join(victim.repo, ".git");
        const snapshot = async () => ({
            config: await readFile(path.join(gitDir, "config"), "utf8"),
            head: await readFile(path.join(gitDir, "HEAD"), "utf8"),
            refs: await git(victim, victim.repo, "for-each-ref"),
            index: await git(victim, victim.repo, "ls-files", "--stage"),
        });
        const before = await snapshot();

        const child = Bun.spawn(
            [
                process.execPath,
                "test",
                import.meta.path,
                "-t",
                "recovers one exact legacy session|fast-forwards a stale worktree before",
            ],
            {
                cwd: repositoryRoot,
                env: {
                    ...process.env,
                    GIT_DIR: gitDir,
                    GIT_INDEX_FILE: path.join(gitDir, "index"),
                },
                stdout: "pipe",
                stderr: "pipe",
            },
        );
        const [exitCode, output] = await Promise.all([
            child.exited,
            new Response(child.stderr).text(),
        ]);

        expect(await snapshot()).toEqual(before);
        expect(exitCode, output).toBe(0);
        expect(output).toMatch(/\b2 pass\b/);
    });

    test("validates repository, PR, and mode", () => {
        expect(() =>
            parseCliArgs([
                "--repo-path",
                "/tmp/repo",
                "--repo",
                "owner/repo",
                "--pr",
                "12",
                "--mode",
                "review",
            ]),
        ).not.toThrow();
        for (const [repository, pr, mode] of [
            ["bad repo", "12", "review"],
            ["owner/repo", "0", "review"],
            ["owner/repo", "1", "attach"],
        ]) {
            expect(() =>
                parseCliArgs([
                    "--repo-path",
                    "/tmp/repo",
                    "--repo",
                    repository!,
                    "--pr",
                    pr!,
                    "--mode",
                    mode!,
                ]),
            ).toThrow();
        }
    });

    test("expands a leading ~ in the repository path against HOME", async () => {
        const harness = await setup();
        const homeRepo = path.join(harness.env.HOME!, "WebstormProjects", "dotfiles");
        await mkdir(homeRepo, { recursive: true });
        const result = await runIntegration(
            {
                repoPath: "~/WebstormProjects/dotfiles",
                repository: "owner/dotfiles",
                prNumber: 123,
                modality: "normal",
            },
            { env: harness.env },
        );

        expect(result.action).toBe("queued");
        expect((await calls(harness)).find((call) => call.command === "wt")?.args).toEqual([
            "-C",
            await realpath(homeRepo),
            "switch",
            "pr:123",
            "-x",
            "pwd",
            "--",
            "-P",
        ]);
    });

    test("reproduces the legacy repeated launch defect in the AoE fixture", async () => {
        const harness = await setup();
        const arguments_ = [
            "--profile",
            "main",
            "add",
            harness.worktree,
            "--title",
            "review owner/dotfiles#123",
            "--group",
            "reviews/dotfiles",
            "-l",
        ];
        expect((await runFixtureCommand(harness, "aoe", arguments_)).exitCode).toBe(0);
        expect((await runFixtureCommand(harness, "aoe", arguments_)).exitCode).toBe(0);
        const fixture = await readFixture(harness);
        expect(fixture.sessions).toHaveLength(1);
        expect(fixture.legacyLaunches).toBe(1);
    });

    test("passes quoted paths and hostile PR prose only as argv data", async () => {
        const harness = await setup();
        const fixture = await readFixture(harness);
        const sentinel = path.join(harness.root, "should-not-exist");
        fixture.metadata!.title = "fix don't $(touch " + sentinel + ")\ncrash";
        fixture.metadata!.body = 'Body with "quotes", semicolons; and commands.';
        fixture.metadata!.headRefName = "feature/quoted branch";
        await writeFixture(harness, fixture);
        expect((await run(harness)).exitCode).toBe(0);
        expect(await Bun.file(sentinel).exists()).toBe(false);
        const recorded = await calls(harness);
        expect(recorded.find((call) => call.command === "wt")?.args).toEqual([
            "-C",
            await realpath(harness.repo),
            "switch",
            "pr:123",
            "-x",
            "pwd",
            "--",
            "-P",
        ]);
        const prompt = recorded.find((call) => call.command === "claude")?.args.at(-1);
        const promptInput = JSON.parse(prompt!.split("\n").at(-1)!) as {
            pullRequest: { title: string; body: string; headBranch: string };
        };
        expect(promptInput.pullRequest).toEqual({
            title: fixture.metadata!.title,
            body: fixture.metadata!.body,
            headBranch: fixture.metadata!.headRefName,
        });
    });

    test("does not register after Worktrunk failure", async () => {
        const harness = await setup({ failures: { wt: true } });
        const result = await run(harness);
        expect(result.exitCode).toBe(1);
        expect(result.stderr).toContain("Worktree preparation failed");
        expect(
            (await calls(harness)).some(
                (call) => call.command === "aoe" && call.args.includes("add"),
            ),
        ).toBe(false);
    });

    test("bounds infrastructure commands separately from Haiku inference", async () => {
        const harness = await setup();
        const observed: Array<{ command: string; timeoutMs?: number }> = [];
        const result = await runIntegration(
            {
                repoPath: harness.repo,
                repository: "owner/dotfiles",
                prNumber: 123,
                modality: "normal",
            },
            {
                env: harness.env,
                runner: async (command, args, options) => {
                    observed.push({ command, timeoutMs: options?.timeoutMs });
                    return await runProcess(command, args, options);
                },
            },
        );

        expect(result.action).toBe("queued");
        expect(observed.find((call) => call.command === "wt")?.timeoutMs).toBe(
            WORKTREE_COMMAND_TIMEOUT_MS,
        );
        for (const call of observed.filter(
            (candidate) => candidate.command === "aoe" || candidate.command === "gh",
        )) {
            expect(call.timeoutMs).toBe(DEFAULT_COMMAND_TIMEOUT_MS);
        }
        expect(
            observed.find((call) => call.command === harness.env.GHD_AOE_CLAUDE_BIN)?.timeoutMs,
        ).toBe(DEFAULT_INFERENCE_TIMEOUT_MS);
    });
});

describe("group and title selection", () => {
    test("uses one constrained metadata-only Haiku invocation", async () => {
        const harness = await setup();
        expect((await run(harness)).exitCode).toBe(0);
        const inferenceCalls = (await calls(harness)).filter((call) => call.command === "claude");
        expect(inferenceCalls).toHaveLength(1);
        const invocation = inferenceCalls[0]!;
        for (const argument of [
            "-p",
            "haiku",
            "--safe-mode",
            "--no-session-persistence",
            "--disable-slash-commands",
            "--strict-mcp-config",
        ]) {
            expect(invocation.args).toContain(argument);
        }
        expect(
            invocation.args.slice(
                invocation.args.indexOf("--tools"),
                invocation.args.indexOf("--tools") + 2,
            ),
        ).toEqual(["--tools", ""]);
        expect(invocation.thinking).toBe("0");
        expect(invocation.args.at(-1)).toContain("owner/dotfiles");
        expect(invocation.args.at(-1)).not.toContain("THIS_IS_A_DIFF");
    });

    test("normalizes fences, humanized groups, prefixes, acronyms, and word count", async () => {
        expect(humanizeRepository("owner/my-cool-project")).toBe("My cool project");
        expect(normalizeTitle("fix API login redirect")).toBe("Fix api login redirect");
        expect(normalizeTitle("Review - ADD TUICR CODE REVIEW TOOL")).toBe("Add tuicr code review");

        const fence = String.fromCharCode(96).repeat(3);
        const harness = await setup({
            groups: [{ name: "Other", path: "Other", session_count: 0, children: [] }],
            metadata: {
                title: "Add the best project title",
                body: "",
                headRefName: "feature/title",
                url: "https://github.com/owner/my-cool-project/pull/123",
            },
            inference: {
                output:
                    fence +
                    'json\n{"group":"My Cool Project","title":"Review - ADD TUICR CODE REVIEW TOOL"}\n' +
                    fence,
            },
        });
        expect((await run(harness, "normal", ["--repo", "owner/my-cool-project"])).exitCode).toBe(
            0,
        );
        expect((await readFixture(harness)).sessions[0]).toMatchObject({
            group: "My cool project",
            title: "Add tuicr code review",
        });
    });

    test("falls back deterministically for failures and unusable source titles", () => {
        expect(
            fallbackNaming(
                "owner/daily-agentic-task-force",
                123,
                ["Other", "Daily agentic task force"],
                { title: "fix(parser)!: handle quoted input safely", body: "", headRefName: "fix" },
            ),
        ).toEqual({ group: "Daily agentic task force", baseTitle: "Handle quoted input safely" });
        expect(
            fallbackNaming("owner/my-cool-project", 123, ["Other"], {
                title: "修正する",
                body: "",
                headRefName: "fix",
            }),
        ).toEqual({ group: "My cool project", baseTitle: "Pull request 123" });
        expect(fallbackNaming("owner/my-cool-project", 123, ["Other"])).toEqual({
            group: "My cool project",
            baseTitle: "Pull request 123",
        });
    });

    test("uses fallback without inference when GitHub metadata is unavailable", async () => {
        const harness = await setup({ metadata: undefined, failures: { gh: true } });
        expect((await run(harness, "review")).exitCode).toBe(0);
        expect((await readFixture(harness)).sessions[0]?.title).toBe("Review - Pull request 123");
        expect(
            (await calls(harness)).filter(
                (call) => call.command === "claude" && call.args[0] === "-p",
            ),
        ).toHaveLength(0);
    });

    test("uses deterministic fallback for malformed output and model failure", async () => {
        const malformed = await setup({ inference: { output: "not-json" } });
        const malformedResult = await run(malformed);
        expect(malformedResult.exitCode).toBe(0);
        expect(malformedResult.stderr).toContain("output was invalid");
        expect((await readFixture(malformed)).sessions[0]?.title).toBe(
            "Improve api login redirect",
        );

        const failed = await setup({
            inference: { exitCode: 7, stderr: "error: unknown option --safe-mode" },
        });
        const failedResult = await run(failed);
        expect(failedResult.exitCode).toBe(0);
        expect(failedResult.stderr).toContain("Haiku naming failed");
        expect(failedResult.stderr).toContain("error: unknown option --safe-mode");
        expect((await readFixture(failed)).sessions[0]?.title).toBe("Improve api login redirect");
    });

    test("keeps hosted identity stable across a temporary metadata failure", async () => {
        const harness = await setup();
        const fixture = await readFixture(harness);
        fixture.metadata!.url = "https://git.example/owner/dotfiles/pull/123";
        await writeFixture(harness, fixture);
        expect((await run(harness)).exitCode).toBe(0);
        const persisted = await readFixture(harness);
        persisted.metadata = undefined;
        persisted.failures.gh = true;
        await writeFixture(harness, persisted);
        expect((await run(harness)).exitCode).toBe(0);
        const recorded = await calls(harness);
        expect(recorded.filter((call) => call.command === "claude")).toHaveLength(1);
        expect(
            recorded.filter((call) => call.command === "aoe" && call.args.includes("add")),
        ).toHaveLength(1);
    });

    test("kills the inference process group at the deadline", async () => {
        const harness = await setup();
        const fixture = await readFixture(harness);
        const deadlineFixture = path.join(harness.bin, "deadline-fixture");
        // Avoid charging Bun's fixture startup against the process-kill deadline.
        await writeFile(
            deadlineFixture,
            '#!/bin/sh\nsleep 60 &\nprintf "%s" "$!" > "$GHD_AOE_TEST_CHILD_PID_FILE"\nwait\n',
        );
        await chmod(deadlineFixture, 0o755);
        expect(DEFAULT_INFERENCE_TIMEOUT_MS).toBe(10_000);
        let childPid: number | undefined;
        // Retry only when the deadline kills the fixture before it records a child.
        // Every attempt must still meet the original inference deadline.
        for (let attempt = 0; attempt < 5; attempt++) {
            const childPidFile = path.join(harness.root, `inference-child-${attempt}.pid`);
            const result = await inferNaming({
                repository: "owner/dotfiles",
                groups: ["Dotfiles"],
                metadata: fixture.metadata!,
                cwd: harness.worktree,
                env: {
                    ...harness.env,
                    GHD_AOE_CLAUDE_BIN: deadlineFixture,
                    GHD_AOE_TEST_CHILD_PID_FILE: childPidFile,
                },
                timeoutMs: 500,
            });
            expect(result.timedOut).toBe(true);
            expect(result.durationMs).toBeLessThan(900);
            const pid = await readFile(childPidFile, "utf8").catch(
                (error: NodeJS.ErrnoException) => {
                    if (error.code === "ENOENT") return undefined;
                    throw error;
                },
            );
            if (pid !== undefined) {
                childPid = Number(pid);
                break;
            }
        }
        expect(childPid).toBeDefined();
        const alive = (): boolean => {
            try {
                process.kill(childPid!, 0);
                return true;
            } catch {
                return false;
            }
        };
        const deadline = Date.now() + 2_000;
        while (alive() && Date.now() < deadline) await Bun.sleep(25);
        expect(alive()).toBe(false);
    }, 10_000);
});

describe("durable identity, reuse, and recovery", () => {
    test("persists a private association and repeats normal mode without work", async () => {
        const harness = await setup();
        const first = await run(harness);
        const second = await run(harness);
        expect(first.exitCode).toBe(0);
        expect(second.exitCode).toBe(0);
        expect(second.stdout.split("\t")[0]).toBe(first.stdout.split("\t")[0]);
        const recorded = await calls(harness);
        expect(recorded.filter((call) => call.command === "claude")).toHaveLength(1);
        expect(
            recorded.filter((call) => call.command === "aoe" && call.args.includes("add")),
        ).toHaveLength(1);
        expect(
            recorded.filter((call) => call.command === "aoe" && call.args.includes("start")),
        ).toHaveLength(0);
        expect((await readFixture(harness)).sessions[0]!.cmdOverride).toBe(
            harness.env.GHD_AOE_CLAUDE_SHIM,
        );

        const recordFiles = await readdir(path.join(harness.stateRoot, "records"));
        expect(recordFiles).toHaveLength(1);
        const recordPath = path.join(harness.stateRoot, "records", recordFiles[0]!);
        expect((await stat(recordPath)).mode & 0o777).toBe(0o600);
        const contents = await readFile(recordPath, "utf8");
        expect(contents).not.toContain("Keeps authentication state");
        expect(contents).not.toContain("feature/login-redirect");
    });

    test("isolates state by profile and full repository identity", async () => {
        const harness = await setup();
        expect((await run(harness)).exitCode).toBe(0);
        expect((await run(harness, "normal", ["--profile", "secondary"])).exitCode).toBe(0);
        const otherWorktree = path.join(harness.root, "other-repository-worktree");
        await mkdir(otherWorktree);
        const fixture = await readFixture(harness);
        fixture.worktree = otherWorktree;
        fixture.metadata!.url = "https://github.com/owner/other-repo/pull/123";
        await writeFixture(harness, fixture);
        expect((await run(harness, "normal", ["--repo", "owner/other-repo"])).exitCode).toBe(0);
        expect(await readdir(path.join(harness.stateRoot, "records"))).toHaveLength(3);
        expect(
            new Set((await readFixture(harness)).sessions.map((session) => session.profile)),
        ).toEqual(new Set(["main", "secondary"]));
    });

    test("shares naming across normal then review with separate IDs", async () => {
        const harness = await setup();
        expect((await run(harness, "normal")).exitCode).toBe(0);
        expect((await run(harness, "review")).exitCode).toBe(0);
        const fixture = await readFixture(harness);
        expect(fixture.sessions.map((session) => session.title)).toEqual([
            "Improve api login redirect",
            "Review - Improve api login redirect",
        ]);
        expect(new Set(fixture.sessions.map((session) => session.id)).size).toBe(2);
        expect(
            (await calls(harness)).filter(
                (call) => call.command === "claude" && call.args[0] === "-p",
            ),
        ).toHaveLength(1);
    });

    test("shares naming across review then normal with separate IDs", async () => {
        const harness = await setup();
        expect((await run(harness, "review")).exitCode).toBe(0);
        expect((await run(harness, "normal")).exitCode).toBe(0);
        const fixture = await readFixture(harness);
        expect(fixture.sessions.map((session) => session.title)).toEqual([
            "Review - Improve api login redirect",
            "Improve api login redirect",
        ]);
        expect(
            (await calls(harness)).filter(
                (call) => call.command === "claude" && call.args[0] === "-p",
            ),
        ).toHaveLength(1);
    });

    test("serializes simultaneous creation", async () => {
        const harness = await setup({
            inference: {
                output: '{"group":"Dotfiles","title":"Concurrent session"}',
                delayMs: 100,
            },
        });
        const [first, second] = await Promise.all([run(harness), run(harness)]);
        expect(first.exitCode).toBe(0);
        expect(second.exitCode).toBe(0);
        expect((await readFixture(harness)).sessions).toHaveLength(1);
        const recorded = await calls(harness);
        expect(recorded.filter((call) => call.command === "claude")).toHaveLength(1);
        expect(
            recorded.filter((call) => call.command === "aoe" && call.args.includes("add")),
        ).toHaveLength(1);
    });

    test("reclaims only a nonce-owned lock from a dead process", async () => {
        const harness = await setup();
        const key = createHash("sha256")
            .update(JSON.stringify(["main", "github.com/owner/dotfiles", 123]))
            .digest("hex");
        const locks = path.join(harness.stateRoot, "locks");
        await mkdir(locks, { recursive: true });
        await writeFile(
            path.join(locks, key + ".lock"),
            JSON.stringify({ pid: 2_147_483_647, nonce: "abandoned" }) + "\n",
        );
        expect((await run(harness)).exitCode).toBe(0);
        expect(await readdir(locks)).toEqual([]);
    });

    test("recovers an interrupted registration from its pending intent", async () => {
        const harness = await setup({ failures: { addAfterCreate: true } });
        expect((await run(harness)).exitCode).toBe(1);
        expect((await run(harness)).exitCode).toBe(0);
        expect((await readFixture(harness)).sessions).toHaveLength(1);
        expect(
            (await calls(harness)).filter(
                (call) => call.command === "aoe" && call.args.includes("add"),
            ),
        ).toHaveLength(1);
    });

    test("recovers one exact legacy session and preserves display metadata", async () => {
        const harness = await setup();
        const fixture = await readFixture(harness);
        fixture.sessions.push({
            id: "legacy-1",
            title: "pr owner/dotfiles#123",
            path: harness.worktree,
            group: "Legacy group",
            profile: "main",
            agent_session_id: null,
        });
        await writeFixture(harness, fixture);
        const result = await run(harness);
        expect(result.exitCode).toBe(0);
        expect(result.stdout).toContain("legacy-1");
        expect(result.stdout).toContain("Legacy group/pr owner/dotfiles#123");
        const recorded = await calls(harness);
        expect(recorded.filter((call) => call.command === "claude")).toHaveLength(0);
        expect(
            recorded.filter((call) => call.command === "aoe" && call.args.includes("add")),
        ).toHaveLength(0);
    });

    test("never starts afresh a stopped review registered before ghd-aoe", async () => {
        const harness = await setup();
        const fixture = await readFixture(harness);
        fixture.sessions.push({
            id: "session-1",
            title: "review owner/dotfiles#123",
            path: harness.worktree,
            group: "Legacy group",
            profile: "main",
            agent_session_id: null,
        });
        await writeFixture(harness, fixture);
        const result = await run(harness, "review");
        expect(result).toMatchObject({ exitCode: 1, stdout: "" });
        expect(result.stderr).toContain("Cannot resume review");
        expect(
            (await calls(harness)).filter(
                (call) =>
                    call.command === "aoe" &&
                    (call.args.includes("start") || call.args.includes("add")),
            ),
        ).toHaveLength(0);
        expect((await readFixture(harness)).starts).toBe(fixture.starts);
        expect(await markerState(harness)).toBe("started");
    });

    test("leaves a running review registered before ghd-aoe alone", async () => {
        const harness = await setup();
        const fixture = await readFixture(harness);
        fixture.sessions.push({
            id: "session-1",
            title: "review owner/dotfiles#123",
            path: harness.worktree,
            group: "Legacy group",
            profile: "main",
            agent_session_id: null,
        });
        fixture.runtime.push({ session: "session-1", state: "running" });
        await writeFixture(harness, fixture);
        const result = await run(harness, "review");
        expect(result.exitCode).toBe(0);
        expect(result.stdout).toContain("running");
        expect(
            (await calls(harness)).filter(
                (call) =>
                    call.command === "aoe" &&
                    (call.args.includes("start") || call.args.includes("add")),
            ),
        ).toHaveLength(0);
        expect((await readFixture(harness)).starts).toBe(fixture.starts);
    });

    test("refuses ambiguous legacy recovery", async () => {
        const harness = await setup();
        const fixture = await readFixture(harness);
        for (const id of ["legacy-1", "legacy-2"]) {
            fixture.sessions.push({
                id,
                title: "pr owner/dotfiles#123",
                path: harness.worktree,
                group: "Legacy",
                profile: "main",
                agent_session_id: null,
            });
        }
        await writeFixture(harness, fixture);
        const result = await run(harness);
        expect(result.exitCode).toBe(1);
        expect(result.stderr).toContain("ambiguous");
        expect((await readFixture(harness)).sessions).toHaveLength(2);
    });

    test("does not adopt a matching title from another worktree", async () => {
        const harness = await setup();
        const elsewhere = path.join(harness.root, "elsewhere");
        await mkdir(elsewhere);
        const fixture = await readFixture(harness);
        fixture.sessions.push({
            id: "unrelated",
            title: "Improve api login redirect",
            path: elsewhere,
            group: "Dotfiles",
            profile: "main",
        });
        await writeFixture(harness, fixture);
        expect((await run(harness)).exitCode).toBe(0);
        expect((await readFixture(harness)).sessions).toHaveLength(2);
    });

    test("rejects an unassociated same-title collision in the selected worktree", async () => {
        const harness = await setup();
        const fixture = await readFixture(harness);
        fixture.sessions.push({
            id: "other-pr",
            title: "Improve api login redirect",
            path: harness.worktree,
            group: "Dotfiles",
            profile: "main",
        });
        await writeFixture(harness, fixture);
        const result = await run(harness);
        expect(result.exitCode).toBe(1);
        expect(result.stderr).toContain("display-name collision");
        expect(
            (await calls(harness)).filter(
                (call) => call.command === "aoe" && call.args.includes("add"),
            ),
        ).toHaveLength(0);
    });

    test("replaces a stale stored ID without repeating naming inference", async () => {
        const harness = await setup();
        expect((await run(harness)).exitCode).toBe(0);
        const fixture = await readFixture(harness);
        fixture.sessions = [];
        await writeFixture(harness, fixture);
        expect((await run(harness)).exitCode).toBe(0);
        const recorded = await calls(harness);
        expect(recorded.filter((call) => call.command === "claude")).toHaveLength(1);
        expect(
            recorded.filter((call) => call.command === "aoe" && call.args.includes("add")),
        ).toHaveLength(2);
    });

    test("preserves manual title and group changes on ID reuse", async () => {
        const harness = await setup();
        expect((await run(harness)).exitCode).toBe(0);
        const fixture = await readFixture(harness);
        fixture.sessions[0]!.title = "My manual name";
        fixture.sessions[0]!.group = "My manual group";
        await writeFixture(harness, fixture);
        const repeated = await run(harness);
        expect(repeated.exitCode).toBe(0);
        expect(repeated.stdout).toContain("My manual group/My manual name");
        expect(
            (await calls(harness)).filter(
                (call) => call.command === "aoe" && call.args.includes("add"),
            ),
        ).toHaveLength(1);
    });
});

const hiddenCases = [
    { label: "trashed", state: "trashed", archivedBeforeTrash: false, operations: ["restore"] },
    { label: "archived", state: "archived", archivedBeforeTrash: false, operations: ["unarchive"] },
    {
        label: "archived then trashed",
        state: "trashed",
        archivedBeforeTrash: true,
        operations: ["restore", "unarchive"],
    },
];

describe("session revival", () => {
    for (const modality of ["normal", "review"] as const) {
        const failureCases = hiddenCases.flatMap((scenario) => {
            const operation = scenario.operations.at(-1)! as "restore" | "unarchive";
            return [
                {
                    ...scenario,
                    label: `${scenario.label} command failure`,
                    failures: { [operation]: true },
                    lifecycle: {},
                    diagnostic: `Unable to ${operation}`,
                },
                {
                    ...scenario,
                    label: `${scenario.label} no transition`,
                    failures: {},
                    lifecycle: { noTransition: operation },
                    diagnostic: `not live after ${operation}`,
                },
            ];
        });
        for (const scenario of [
            ...failureCases,
            ...(["fail", "missing", "omit-state"] as const).map((refresh) => ({
                ...hiddenCases[0]!,
                label: `refresh ${refresh}`,
                failures: {},
                lifecycle: { refresh },
                diagnostic:
                    refresh === "fail"
                        ? "after restore: Unable to inspect"
                        : refresh === "missing"
                          ? "Session not found"
                          : "state: missing",
            })),
        ]) {
            test(`${modality} revival retries retained ID after ${scenario.label}`, async () => {
                const harness = await setup();
                const fixture = await readFixture(harness);
                const before: FixtureSession = {
                    id: "retained-session",
                    title: `${modality === "review" ? "review" : "pr"} owner/dotfiles#123`,
                    path: harness.worktree,
                    group: "Preserved group",
                    profile: "main",
                    state: scenario.state,
                    archivedBeforeTrash: scenario.archivedBeforeTrash,
                    agent_session_id: "00000000-0000-4000-8000-000000000123",
                };
                fixture.sessions = [before];
                fixture.failures = scenario.failures;
                fixture.lifecycle = scenario.lifecycle;
                await writeFixture(harness, fixture);
                await writeTranscript(harness, before.agent_session_id!);
                harness.env.GHD_AOE_REVIVE_TIMEOUT_MS = "300";

                const failed = await run(harness, modality);
                expect(failed.exitCode).toBe(1);
                expect(failed.stdout).toBe("");
                expect(failed.stderr).toContain(scenario.diagnostic);
                expect(failed.stderr).toContain(before.id);
                const afterFailure = await readFixture(harness);
                expect(afterFailure.sessions).toHaveLength(1);
                expect(afterFailure.starts ?? 0).toBe(0);
                const recorded = await calls(harness);
                expect(
                    recorded.filter(
                        (call) =>
                            call.command === "claude" ||
                            call.args.includes("add") ||
                            call.args.includes("start"),
                    ),
                ).toHaveLength(0);
                expect(
                    recorded
                        .filter((call) => ["restore", "unarchive"].includes(call.args[3]!))
                        .map((call) => call.args),
                ).toEqual(
                    scenario.operations.map((operation) => [
                        "--profile",
                        "main",
                        "session",
                        operation,
                        before.id,
                    ]),
                );
                const records = await readdir(path.join(harness.stateRoot, "records"));
                const record = JSON.parse(
                    await readFile(path.join(harness.stateRoot, "records", records[0]!), "utf8"),
                );
                expect(record.associations[modality].id).toBe(before.id);
                if (scenario.operations.length === 2)
                    expect(afterFailure.sessions[0]!.state).toBe("archived");

                afterFailure.failures = {};
                afterFailure.lifecycle = {};
                await writeFixture(harness, afterFailure);
                await writeFile(harness.logPath, "");
                const retried = await run(harness, modality);
                expect(retried.exitCode).toBe(0);
                expect(retried.stdout).toContain(before.id);
                expect(retried.stdout).toContain(modality === "review" ? "resumed" : "queued");
                const afterRetry = await readFixture(harness);
                expect(afterRetry.sessions).toEqual([{ ...before, state: "live" }]);
                expect(afterRetry.starts ?? 0).toBe(modality === "review" ? 1 : 0);
                const retryCalls = await calls(harness);
                expect(
                    retryCalls.filter(
                        (call) => call.command === "claude" || call.args.includes("add"),
                    ),
                ).toHaveLength(0);
                const remaining =
                    afterFailure.sessions[0]!.state === "live" ? [] : scenario.operations.slice(-1);
                expect(
                    retryCalls
                        .filter((call) => ["restore", "unarchive"].includes(call.args[3]!))
                        .map((call) => call.args[3]),
                ).toEqual(remaining);
                if (modality === "review")
                    expect(afterRetry.lastLaunchArgs).toEqual([
                        "--resume",
                        before.agent_session_id!,
                    ]);
            }, 30_000);
        }
    }

    for (const recovery of ["pending", "legacy"] as const) {
        for (const modality of ["normal", "review"] as const) {
            for (const state of ["trashed", "archived"]) {
                test(`${recovery} ${modality} recovery revives ${state}`, async () => {
                    const harness = await setup();
                    if (recovery === "pending") {
                        const fixture = await readFixture(harness);
                        fixture.failures.addAfterCreate = true;
                        await writeFixture(harness, fixture);
                        expect((await run(harness, modality)).exitCode).toBe(1);
                    }
                    const fixture = await readFixture(harness);
                    if (recovery === "legacy") {
                        fixture.sessions.push({
                            id: "legacy-session",
                            title: `${modality === "review" ? "review" : "pr"} owner/dotfiles#123`,
                            path: harness.worktree,
                            group: "Legacy group",
                            profile: "main",
                        });
                    }
                    Object.assign(fixture.sessions[0]!, {
                        state,
                        agent_session_id: "00000000-0000-4000-8000-000000000123",
                    });
                    const before = { ...fixture.sessions[0]! };
                    await writeFixture(harness, fixture);
                    await writeTranscript(harness, before.agent_session_id!);
                    await writeFile(harness.logPath, "");
                    const result = await run(harness, modality);
                    expect(result.exitCode).toBe(0);
                    expect(result.stdout).toContain(before.id);
                    expect(result.stdout).toContain(`${before.group}/${before.title}`);
                    expect((await readFixture(harness)).sessions).toEqual([
                        { ...before, state: "live" },
                    ]);
                    const recorded = await calls(harness);
                    expect(
                        recorded.filter(
                            (call) => call.command === "claude" || call.args.includes("add"),
                        ),
                    ).toHaveLength(0);
                    expect(
                        recorded.filter((call) =>
                            call.args.includes(state === "trashed" ? "restore" : "unarchive"),
                        ),
                    ).toHaveLength(1);
                    const records = await readdir(path.join(harness.stateRoot, "records"));
                    const record = JSON.parse(
                        await readFile(
                            path.join(harness.stateRoot, "records", records[0]!),
                            "utf8",
                        ),
                    );
                    expect(record.associations[modality].id).toBe(before.id);
                    expect(record.pending).toBeUndefined();
                    if (modality === "review") {
                        expect((await readFixture(harness)).lastLaunchArgs).toContain("--resume");
                    }
                });
            }
        }
    }

    for (const scenario of hiddenCases) {
        test(`review resumes the same conversation after ${scenario.label}`, async () => {
            const harness = await setup();
            expect((await run(harness, "review")).exitCode).toBe(0);
            const fixture = await readFixture(harness);
            Object.assign(fixture.sessions[0]!, {
                state: scenario.state,
                archivedBeforeTrash: scenario.archivedBeforeTrash,
                title: "My review title",
                group: "My review group",
            });
            fixture.runtime = [];
            const before = { ...fixture.sessions[0]! };
            await writeFixture(harness, fixture);
            await writeFile(harness.logPath, "");
            const result = await run(harness, "review");
            expect(result.exitCode).toBe(0);
            expect(result.stdout).toContain("resumed");
            expect(result.stdout).toContain(`${before.group}/${before.title}`);
            const after = await readFixture(harness);
            expect(after.sessions).toEqual([{ ...before, state: "live" }]);
            expect(after.starts).toBe(2);
            expect(after.lastLaunchArgs).toEqual([
                "/autonomous:review-team owner/dotfiles#123",
                "--resume",
                before.agent_session_id!,
            ]);
            const recorded = await calls(harness);
            expect(recorded.filter((call) => call.command === "claude")).toHaveLength(0);
            const aoe = recorded.filter((call) => call.command === "aoe");
            expect(aoe.filter((call) => call.args.includes("add"))).toHaveLength(0);
            expect(
                aoe
                    .filter((call) => ["restore", "unarchive", "start"].includes(call.args[3]!))
                    .map((call) => call.args),
            ).toEqual(
                [...scenario.operations, "start"].map((operation) => [
                    "--profile",
                    "main",
                    "session",
                    operation,
                    before.id,
                ]),
            );
            expect(aoe.flatMap((call) => call.args).join(" ")).not.toMatch(
                /\/(autonomous:)?review-team/,
            );
        });
    }

    for (const scenario of [
        ...hiddenCases,
        { label: "live", state: "live", operations: [] },
        { label: "omitted state", state: "live", omitState: true, operations: [] },
        { label: "unknown state", state: "future-state", operations: [] },
    ]) {
        test(`normal reuse of ${scenario.label} preserves identity`, async () => {
            const harness = await setup();
            const args = ["--profile", "secondary"];
            expect((await run(harness, "normal", args)).exitCode).toBe(0);
            const fixture = await readFixture(harness);
            Object.assign(fixture.sessions[0]!, scenario, {
                title: "My chosen title",
                group: "My chosen group",
                agent_session_id: "00000000-0000-4000-8000-000000000123",
            });
            const before = { ...fixture.sessions[0]! };
            // The same ID in another profile must not be mutated.
            fixture.sessions.unshift({ ...before, profile: "main", state: "trashed" });
            await writeFixture(harness, fixture);
            await writeFile(harness.logPath, "");
            const result = await run(harness, "normal", args);
            expect(result.exitCode).toBe(0);
            expect(result.stdout).toContain("queued");
            expect(result.stdout).toContain(before.id);
            expect(result.stdout).toContain(`${before.group}/${before.title}`);
            const after = await readFixture(harness);
            expect(after.sessions).toHaveLength(2);
            expect(after.sessions[0]!.state).toBe("trashed");
            expect(after.sessions[1]).toEqual({
                ...before,
                state: scenario.operations.length ? "live" : before.state,
            });
            const recorded = await calls(harness);
            expect(recorded.filter((call) => call.command === "claude")).toHaveLength(0);
            const aoe = recorded.filter((call) => call.command === "aoe");
            expect(
                aoe.filter((call) => call.args.includes("add") || call.args.includes("start")),
            ).toHaveLength(0);
            expect(
                aoe.filter((call) => call.args.includes("session")).map((call) => call.args),
            ).toEqual(
                scenario.operations.flatMap((operation) => [
                    ["--profile", "secondary", "session", operation, before.id],
                    ["--profile", "secondary", "session", "show", before.id, "--json"],
                ]),
            );
            expect(aoe.filter((call) => call.args.includes("list"))).toHaveLength(1);
        });
    }
});

describe("session revival with lagging daemon reads", () => {
    for (const modality of ["normal", "review"] as const) {
        for (const scenario of hiddenCases) {
            test(`${modality} revival of ${scenario.label} waits out lagging daemon reads`, async () => {
                const harness = await setup();
                expect((await run(harness, modality)).exitCode).toBe(0);
                const fixture = await readFixture(harness);
                Object.assign(fixture.sessions[0]!, {
                    state: scenario.state,
                    archivedBeforeTrash: scenario.archivedBeforeTrash,
                    agent_session_id: "00000000-0000-4000-8000-000000000123",
                });
                fixture.runtime = [];
                fixture.lifecycle = { staleReads: 2 };
                await writeFixture(harness, fixture);
                await writeTranscript(harness, fixture.sessions[0]!.agent_session_id!);
                await writeFile(harness.logPath, "");

                const result = await run(harness, modality);
                expect(result.stderr).toBe("");
                expect(result.exitCode).toBe(0);
                expect(result.stdout).toContain(fixture.sessions[0]!.id);
                expect((await readFixture(harness)).sessions[0]!.state).toBe("live");
                expect(
                    (await calls(harness))
                        .filter((call) => ["restore", "unarchive"].includes(call.args[3]!))
                        .map((call) => call.args[3]),
                ).toEqual(scenario.operations);
            });
        }
    }
});

describe("review lifecycle", () => {
    test("starts a new review through the installed shim with the instruction as one argument", async () => {
        const harness = await setup();
        expect((await run(harness, "review")).exitCode).toBe(0);
        const fixture = await readFixture(harness);
        expect(fixture.starts).toBe(1);
        expect(fixture.lastLaunchArgs).toEqual([
            "/autonomous:review-team owner/dotfiles#123",
            "--session-id",
            "00000000-0000-4000-8000-000000000001",
        ]);
        expect(fixture.lastCommandOverride).toBe(
            `PATH='${path.dirname(harness.env.GHD_AOE_CLAUDE_SHIM!)}:${harness.env.PATH}' claude`,
        );
        const addCall = (await calls(harness)).find(
            (call) => call.command === "aoe" && call.args.includes("add"),
        );
        expect(addCall?.args).not.toContain("--trust-hooks");
        expect(addCall?.args).not.toContain("-l");
        expect(addCall?.args).not.toContain("--launch");
        const markerFiles = await readdir(path.join(harness.stateRoot, "reviews"));
        expect(markerFiles).toEqual(["session-1.json"]);
        expect(
            (await stat(path.join(harness.stateRoot, "reviews", markerFiles[0]!))).mode & 0o777,
        ).toBe(0o600);
    });

    test("leaves a running review alone and resumes a stopped conversation", async () => {
        const harness = await setup();
        expect((await run(harness, "review")).exitCode).toBe(0);
        expect((await run(harness, "review")).exitCode).toBe(0);
        let fixture = await readFixture(harness);
        expect(fixture.starts).toBe(1);

        fixture.runtime = [];
        await writeFixture(harness, fixture);
        expect((await run(harness, "review")).exitCode).toBe(0);
        fixture = await readFixture(harness);
        expect(fixture.starts).toBe(2);
        expect(fixture.lastLaunchArgs).toEqual([
            "/autonomous:review-team owner/dotfiles#123",
            "--resume",
            "00000000-0000-4000-8000-000000000001",
        ]);
        expect(
            (await calls(harness)).filter(
                (call) => call.command === "aoe" && call.args.includes("add"),
            ),
        ).toHaveLength(1);
    });

    test("rejects a fresh replacement after conversation loss", async () => {
        const harness = await setup();
        expect((await run(harness, "review")).exitCode).toBe(0);
        const fixture = await readFixture(harness);
        fixture.runtime = [];
        fixture.sessions[0]!.agent_session_id = null;
        await writeFixture(harness, fixture);
        const retry = await run(harness, "review");
        expect(retry.exitCode).toBe(1);
        expect(retry.stderr).toContain("recorded conversation is missing");
        expect((await readFixture(harness)).starts).toBe(1);
    });

    test("names the purge command when it refuses a review whose conversation is gone", async () => {
        const harness = await setup();
        const profile = ["--profile", "work"];
        expect((await run(harness, "review", profile)).exitCode).toBe(0);
        const fixture = await readFixture(harness);
        fixture.runtime = [];
        fixture.sessions[0]!.agent_session_id = null;
        await writeFixture(harness, fixture);
        const refused = await run(harness, "review", profile);
        expect(refused).toMatchObject({ exitCode: 1, stdout: "" });
        expect(refused.stderr).toMatch(
            /\baoe --profile work remove (--purge session-1|session-1 --purge)\b/,
        );
        expect((await readFixture(harness)).starts).toBe(1);
    });

    // The shim in the new pane may read the marker after F returns, and it refuses the
    // first launch of a review marked started.
    test("marks a review started only once its conversation has a transcript", async () => {
        const harness = await setup();
        expect((await run(harness, "review")).stdout).toContain("started");
        expect(await markerState(harness)).toBe("registered");

        await rm(transcriptPath(harness, firstConversation));
        expect((await run(harness, "review")).stdout).toContain("running");
        expect(await markerState(harness)).toBe("registered");

        await writeTranscript(harness, firstConversation);
        expect((await run(harness, "review")).stdout).toContain("running");
        expect(await markerState(harness)).toBe("started");
    });

    test("does not start afresh a review the shim marked started", async () => {
        const harness = await setup({ failures: { start: true } });
        expect((await run(harness, "review")).exitCode).toBe(1);
        expect(await markerState(harness)).toBe("registered");

        const claude = path.join(harness.env.HOME!, ".local", "bin", "claude");
        await writeFile(claude, "#!/bin/sh\n");
        await chmod(claude, 0o755);
        const launch = await runProcess(
            "/bin/sh",
            [shim, "/autonomous:review-team owner/dotfiles#123"],
            {
                cwd: harness.worktree,
                env: { ...harness.env, AOE_PROFILE: "main", AOE_INSTANCE_ID: "session-1" },
            },
        );
        expect(launch.exitCode).toBe(0);
        const fixture = await readFixture(harness);
        fixture.failures.start = false;
        await writeFixture(harness, fixture);

        const refused = await run(harness, "review");
        expect(refused.exitCode).toBe(1);
        expect(refused.stderr).toContain("recorded conversation is missing");
        expect((await readFixture(harness)).starts ?? 0).toBe(0);
        expect(await markerState(harness)).toBe("started");
    });

    test("refuses to resume a conversation whose transcript is gone", async () => {
        const harness = await setup();
        expect((await run(harness, "review")).exitCode).toBe(0);
        const fixture = await readFixture(harness);
        fixture.runtime = [];
        await writeFixture(harness, fixture);
        await rm(transcriptPath(harness, firstConversation));
        const retry = await run(harness, "review");
        expect(retry.exitCode).toBe(1);
        expect(retry.stdout).toBe("");
        expect(retry.stderr).toContain("recorded conversation is missing");
        expect((await readFixture(harness)).starts).toBe(1);
    });

    test("refuses a review first started from AoE after F failed, once its transcript is gone", async () => {
        const harness = await setup();
        await commitFile(harness, harness.author, "pushed-later.txt");
        await pushPullRequest(harness);
        await commitFile(harness, harness.worktree, "unpushed.txt");
        expect((await run(harness, "review")).exitCode).toBe(1);
        expect((await readFixture(harness)).starts ?? 0).toBe(0);

        await runFixtureCommand(harness, "aoe", [
            "--profile",
            "main",
            "session",
            "start",
            "session-1",
        ]);
        const fixture = await readFixture(harness);
        expect(fixture.starts).toBe(1);
        await writeFixture(harness, { ...fixture, runtime: [], lastLaunchArgs: undefined });
        await rm(transcriptPath(harness, firstConversation));
        await git(harness, harness.worktree, "fetch", "-q", "origin");
        await git(
            harness,
            harness.worktree,
            "reset",
            "-q",
            "--hard",
            "origin/feature/login-redirect",
        );

        const refused = await run(harness, "review");
        const { starts, lastLaunchArgs } = await readFixture(harness);
        expect({ starts, lastLaunchArgs }).toEqual({ starts: 1, lastLaunchArgs: undefined });
        expect(refused).toMatchObject({ exitCode: 1, stdout: "" });
        expect(refused.stderr.trim()).not.toBe("");
    });

    test.each(["/autonomous:review-team", "/review-team"])(
        "never starts afresh a review registered with the shim's path and %s in two words",
        async (command) => {
            const harness = await setup();
            expect((await run(harness, "review")).exitCode).toBe(0);
            const fixture = await readFixture(harness);
            Object.assign(fixture.sessions[0]!, {
                cmdOverride: harness.env.GHD_AOE_CLAUDE_SHIM,
                extraArgs: command + " owner/dotfiles#123",
                agent_session_id: null,
            });
            await writeFixture(harness, fixture);
            const markerPath = path.join(harness.stateRoot, "reviews", "session-1.json");
            const marker = JSON.parse(await readFile(markerPath, "utf8"));
            await writeFile(markerPath, JSON.stringify({ ...marker, launchState: "started" }));

            expect((await run(harness, "review")).stdout).toContain("running");
            expect(await markerState(harness)).toBe("started");

            fixture.runtime = [];
            await writeFixture(harness, fixture);
            const refused = await run(harness, "review");
            expect(refused.exitCode).toBe(1);
            expect(refused.stderr).toContain("recorded conversation is missing");
            expect((await readFixture(harness)).starts).toBe(1);

            const fromAoE = await runProcess("/bin/sh", [shim, command, "owner/dotfiles#123"], {
                cwd: harness.worktree,
                env: { ...harness.env, AOE_PROFILE: "main", AOE_INSTANCE_ID: "session-1" },
            });
            expect(fromAoE.exitCode).toBe(65);
        },
    );

    describe("when the pull request's branch moves between the clone and a worktree", () => {
        const branch = "feature/login-redirect";
        const checkOutIn = async (harness: Harness, place: "clone" | "worktree") => {
            const [from, to] =
                place === "clone"
                    ? [harness.worktree, harness.repo]
                    : [harness.repo, harness.worktree];
            await git(harness, from, "checkout", "-q", "--detach");
            await git(harness, to, "checkout", "-q", branch);
            await writeFixture(harness, { ...(await readFixture(harness)), worktree: to });
        };
        const stopReview = async (harness: Harness) =>
            await writeFixture(harness, { ...(await readFixture(harness)), runtime: [] });
        const aoeCalls = async (harness: Harness, operation: "add" | "start") =>
            (await calls(harness)).filter(
                (call) => call.command === "aoe" && call.args.includes(operation),
            );

        test.each([
            ["clone", "worktree"],
            ["worktree", "clone"],
        ] as const)("resumes a review stopped in the %s from the %s", async (first, then) => {
            const harness = await setup();
            await checkOutIn(harness, first);
            expect((await run(harness, "review")).stdout).toContain("started");
            await stopReview(harness);
            await checkOutIn(harness, then);

            await run(harness, "review");
            expect(await aoeCalls(harness, "add")).toHaveLength(1);
            const started = (await aoeCalls(harness, "start")).map((call) => call.args.at(-1));
            expect(started).toEqual(["session-1", "session-1"]);

            const claude = path.join(harness.env.HOME!, ".local", "bin", "claude");
            await writeFile(claude, "#!/bin/sh\nprintf '%s\\n' \"$@\"\n");
            await chmod(claude, 0o755);
            const { lastLaunchArgs, sessions } = await readFixture(harness);
            const launch = await runProcess("/bin/sh", [shim, ...lastLaunchArgs!], {
                cwd: sessions[0]!.path,
                env: { ...harness.env, AOE_PROFILE: "main", AOE_INSTANCE_ID: "session-1" },
            });
            expect(launch.stdout.trim().split("\n")).toEqual(["--resume", firstConversation]);
        });

        test.each([
            ["clone", "worktree"],
            ["worktree", "clone"],
        ] as const)(
            "refuses a review started with the old command in the %s from the %s",
            async (first, then) => {
                const harness = await setup();
                await checkOutIn(harness, first);
                expect((await run(harness, "review")).stdout).toContain("started");
                const fixture = await readFixture(harness);
                Object.assign(fixture.sessions[0]!, {
                    cmdOverride: harness.env.GHD_AOE_CLAUDE_SHIM,
                    extraArgs: "/review-team owner/dotfiles#123",
                    agent_session_id: null,
                });
                await writeFixture(harness, fixture);
                await stopReview(harness);
                await checkOutIn(harness, then);

                const refused = await run(harness, "review");
                expect(await aoeCalls(harness, "add")).toHaveLength(1);
                expect(await aoeCalls(harness, "start")).toHaveLength(1);
                expect(refused).toMatchObject({ exitCode: 1, stdout: "" });
                expect(refused.stderr.trim()).not.toBe("");
            },
        );

        test.each([
            ["clone", "worktree"],
            ["worktree", "clone"],
        ] as const)(
            "refuses a review from before ghd-aoe stopped in the %s from the %s",
            async (first, then) => {
                const harness = await setup();
                await checkOutIn(harness, first);
                const fixture = await readFixture(harness);
                fixture.sessions.push({
                    id: "legacy-1",
                    title: "review owner/dotfiles#123",
                    path: fixture.worktree,
                    group: "reviews/owner/dotfiles",
                    profile: "main",
                    extraArgs: "/review-team owner/dotfiles#123",
                    agent_session_id: null,
                });
                await writeFixture(harness, fixture);
                await checkOutIn(harness, then);

                const refused = await run(harness, "review");
                expect(await aoeCalls(harness, "add")).toHaveLength(0);
                expect(await aoeCalls(harness, "start")).toHaveLength(0);
                expect(refused).toMatchObject({ exitCode: 1, stdout: "" });
                expect(refused.stderr.trim()).not.toBe("");
            },
        );

        test.each([
            ["clone", "worktree"],
            ["worktree", "clone"],
        ] as const)(
            "resumes a review first started from AoE after F failed, stopped in the %s, from the %s",
            async (first, then) => {
                const harness = await setup();
                await checkOutIn(harness, first);
                const place = (await readFixture(harness)).worktree;
                await commitFile(harness, harness.author, "pushed-later.txt");
                await pushPullRequest(harness);
                await commitFile(harness, place, "unpushed.txt");
                expect((await run(harness, "review")).exitCode).toBe(1);
                expect(await aoeCalls(harness, "add")).toHaveLength(1);
                expect(await aoeCalls(harness, "start")).toHaveLength(0);

                const claude = path.join(harness.env.HOME!, ".local", "bin", "claude");
                await writeFile(claude, "#!/bin/sh\nprintf '%s\\n' \"$@\"\n");
                await chmod(claude, 0o755);
                const launch = async () => {
                    const { lastLaunchArgs, sessions } = await readFixture(harness);
                    const launched = await runProcess("/bin/sh", [shim, ...lastLaunchArgs!], {
                        cwd: sessions[0]!.path,
                        env: { ...harness.env, AOE_PROFILE: "main", AOE_INSTANCE_ID: "session-1" },
                    });
                    return launched.stdout.trim().split("\n");
                };
                await runFixtureCommand(harness, "aoe", [
                    "--profile",
                    "main",
                    "session",
                    "start",
                    "session-1",
                ]);
                expect(await launch()).toEqual([
                    "/autonomous:review-team owner/dotfiles#123",
                    "--session-id",
                    firstConversation,
                ]);
                await stopReview(harness);
                await git(harness, place, "fetch", "-q", "origin");
                await git(harness, place, "reset", "-q", "--hard", "origin/feature/login-redirect");
                await checkOutIn(harness, then);

                await run(harness, "review");
                expect(await aoeCalls(harness, "add")).toHaveLength(1);
                const started = (await aoeCalls(harness, "start")).map((call) => call.args.at(-1));
                expect(started).toEqual(["session-1", "session-1"]);
                expect(await launch()).toEqual(["--resume", firstConversation]);
            },
        );

        test("prefers the current worktree among reviews from before ghd-aoe", async () => {
            const harness = await setup();
            const fixture = await readFixture(harness);
            for (const [id, place] of [
                ["legacy-1", harness.root],
                ["legacy-2", harness.worktree],
                ["legacy-3", harness.root],
            ] as const) {
                fixture.sessions.push({
                    id,
                    title: "review owner/dotfiles#123",
                    path: place,
                    group: "reviews/owner/dotfiles",
                    profile: "main",
                    agent_session_id: null,
                });
            }
            fixture.runtime.push({ session: "legacy-2", state: "running" });
            await writeFixture(harness, fixture);
            expect((await run(harness, "review")).stdout).toContain("legacy-2\trunning");
        });

        test("refuses several reviews from before ghd-aoe in other worktrees", async () => {
            const harness = await setup();
            const fixture = await readFixture(harness);
            for (const id of ["legacy-1", "legacy-2"]) {
                fixture.sessions.push({
                    id,
                    title: "review owner/dotfiles#123",
                    path: harness.repo,
                    group: "reviews/owner/dotfiles",
                    profile: "main",
                    agent_session_id: null,
                });
            }
            await writeFixture(harness, fixture);
            const refused = await run(harness, "review");
            expect(refused.exitCode).toBe(1);
            expect(refused.stderr).toContain("ambiguous");
            expect(await aoeCalls(harness, "add")).toHaveLength(0);
        });

        test.each(["running", "recorded without a transcript", "never started"])(
            "with no marker, handles a registered review that is %s",
            async (state) => {
                const harness = await setup({ failures: { start: true } });
                expect((await run(harness, "review")).exitCode).toBe(1);
                await rm(path.join(harness.stateRoot, "reviews", "session-1.json"));
                const fixture = await readFixture(harness);
                fixture.failures = {};
                if (state === "running") {
                    fixture.runtime.push({ session: "session-1", state: "running" });
                } else if (state !== "never started") {
                    fixture.sessions[0]!.agent_session_id = firstConversation;
                }
                await writeFixture(harness, fixture);
                await checkOutIn(harness, "clone");

                const result = await run(harness, "review");
                expect(await aoeCalls(harness, "add")).toHaveLength(
                    state === "never started" ? 2 : 1,
                );
                if (state === "running") expect(result.stdout).toContain("session-1\trunning");
                else if (state === "never started") expect(result.stdout).toContain("started");
                else expect(result.stderr).toContain("recorded conversation is missing");
            },
        );

        test("leaves a running review alone", async () => {
            const harness = await setup();
            expect((await run(harness, "review")).stdout).toContain("started");
            await checkOutIn(harness, "clone");

            expect((await run(harness, "review")).stdout).toContain("running");
            expect(await aoeCalls(harness, "add")).toHaveLength(1);
            expect(await aoeCalls(harness, "start")).toHaveLength(1);
        });

        test("does not start afresh a review started from AoE", async () => {
            const harness = await setup({ failures: { start: true } });
            expect((await run(harness, "review")).exitCode).toBe(1);
            const claude = path.join(harness.env.HOME!, ".local", "bin", "claude");
            await writeFile(claude, "#!/bin/sh\n");
            await chmod(claude, 0o755);
            await runProcess("/bin/sh", [shim, "/autonomous:review-team owner/dotfiles#123"], {
                cwd: harness.worktree,
                env: { ...harness.env, AOE_PROFILE: "main", AOE_INSTANCE_ID: "session-1" },
            });
            expect(await markerState(harness)).toBe("started");
            await writeFixture(harness, { ...(await readFixture(harness)), failures: {} });
            await checkOutIn(harness, "clone");

            const refused = await run(harness, "review");
            expect(refused.exitCode).toBe(1);
            expect(refused.stderr).toContain("recorded conversation is missing");
            expect(await aoeCalls(harness, "add")).toHaveLength(1);
        });

        test("reports AoE's failure when the review's worktree was removed", async () => {
            const harness = await setup();
            expect((await run(harness, "review")).stdout).toContain("started");
            await stopReview(harness);
            await checkOutIn(harness, "clone");
            await git(harness, harness.repo, "worktree", "remove", "--force", harness.worktree);
            await writeFixture(harness, {
                ...(await readFixture(harness)),
                failures: { start: true },
            });

            const failed = await run(harness, "review");
            expect(failed).toMatchObject({ exitCode: 1, stdout: "" });
            expect(failed.stderr).toContain("AoE review launch failed");
            expect(await aoeCalls(harness, "add")).toHaveLength(1);
        });
    });

    test("retains a registered association after startup failure", async () => {
        const harness = await setup({ failures: { start: true } });
        const failed = await run(harness, "review");
        expect(failed.exitCode).toBe(1);
        expect(failed.stderr).toContain("AoE review launch failed");
        const fixture = await readFixture(harness);
        fixture.failures.start = false;
        await writeFixture(harness, fixture);
        expect((await run(harness, "review")).exitCode).toBe(0);
        const recorded = await calls(harness);
        expect(
            recorded.filter((call) => call.command === "aoe" && call.args.includes("add")),
        ).toHaveLength(1);
        expect(
            recorded.filter((call) => call.command === "claude" && call.args[0] === "-p"),
        ).toHaveLength(1);
    });

    test.each(["absent", "disabled", "installed for another project"])(
        "registers no review while the autonomous plugin is %s",
        async (scenario) => {
            const harness = await setup();
            const fixture = await readFixture(harness);
            fixture.plugins = {
                absent: [{ id: "other@marketplace", scope: "user", enabled: true }],
                disabled: [{ ...autonomousPlugin, enabled: false }],
                "installed for another project": [
                    {
                        ...autonomousPlugin,
                        scope: "project",
                        projectPath: await realpath(harness.repo),
                    },
                ],
            }[scenario];
            await writeFixture(harness, fixture);

            const refused = await run(harness, "review");
            expect(refused.exitCode).not.toBe(0);
            expect(refused.stderr).toContain(pluginInstallCommand);
            const after = await readFixture(harness);
            expect(after.sessions).toEqual([]);
            expect(after.starts ?? 0).toBe(0);
            // Claude Code resolves `enabled` against the directory it runs in.
            expect(
                (await calls(harness))
                    .filter((call) => call.command === "claude" && call.args[0] === "plugin")
                    .map((call) => call.cwd),
            ).toEqual([await realpath(harness.worktree)]);
        },
    );

    test("starts a review registered earlier only once the autonomous plugin is installed", async () => {
        const harness = await setup({ failures: { start: true } });
        expect((await run(harness, "review")).exitCode).toBe(1);
        const fixture = await readFixture(harness);
        fixture.failures.start = false;
        fixture.plugins = [];
        await writeFixture(harness, fixture);

        const refused = await run(harness, "review");
        expect(refused.exitCode).not.toBe(0);
        expect(refused.stderr).toContain(pluginInstallCommand);
        const after = await readFixture(harness);
        expect(after.sessions).toHaveLength(1);
        expect(after.starts ?? 0).toBe(0);

        after.plugins = [autonomousPlugin];
        await writeFixture(harness, after);
        const started = await run(harness, "review");
        expect(started.exitCode).toBe(0);
        expect(started.stdout).toContain("started");
    });

    test("starts a review with the autonomous plugin installed for its worktree", async () => {
        const harness = await setup();
        const fixture = await readFixture(harness);
        fixture.plugins = [
            { ...autonomousPlugin, scope: "project", projectPath: await realpath(harness.repo) },
            {
                ...autonomousPlugin,
                scope: "project",
                projectPath: await realpath(harness.worktree),
            },
        ];
        await writeFixture(harness, fixture);
        expect((await run(harness, "review")).exitCode).toBe(0);
        expect((await readFixture(harness)).starts).toBe(1);
    });

    test("does not need the autonomous plugin for a running or resumed review or normal mode", async () => {
        const harness = await setup();
        expect((await run(harness, "review")).exitCode).toBe(0);
        const fixture = await readFixture(harness);
        fixture.plugins = [];
        await writeFixture(harness, fixture);
        await writeFile(harness.logPath, "");
        expect((await run(harness, "review")).stdout).toContain("running");

        fixture.runtime = [];
        await writeFixture(harness, fixture);
        expect((await run(harness, "review")).stdout).toContain("resumed");
        expect((await run(harness, "normal")).stdout).toContain("queued");
        expect((await calls(harness)).filter((call) => call.args[0] === "plugin")).toHaveLength(0);
    });
});

describe("review subject", () => {
    const worktreeHead = (harness: Harness) => git(harness, harness.worktree, "rev-parse", "HEAD");
    const advancePullRequest = async (harness: Harness): Promise<string> => {
        const head = await commitFile(harness, harness.author, "pushed-later.txt");
        await pushPullRequest(harness);
        return head;
    };

    test("fast-forwards a stale worktree before starting a new review", async () => {
        const harness = await setup();
        const head = await advancePullRequest(harness);
        expect(await launchReview(harness, () => worktreeHead(harness))).toBe(head);
        expect(await git(harness, harness.worktree, "symbolic-ref", "--short", "HEAD")).toBe(
            "feature/login-redirect",
        );
    });

    test("fast-forwards before the first launch of a review that never started", async () => {
        const harness = await setup({ failures: { start: true } });
        expect((await run(harness, "review")).exitCode).toBe(1);
        const fixture = await readFixture(harness);
        fixture.failures.start = false;
        await writeFixture(harness, fixture);
        const head = await advancePullRequest(harness);
        expect(await launchReview(harness, () => worktreeHead(harness))).toBe(head);
    });

    test("fetches the pull request from the remote that names its repository", async () => {
        const harness = await setup();
        const fork = path.join(harness.root, "github.com", "contributor", "dotfiles.git");
        await git(harness, harness.root, "clone", "-q", "--bare", harness.remote, fork);
        await git(harness, harness.repo, "remote", "rename", "origin", "upstream");
        await git(
            harness,
            harness.repo,
            "remote",
            "add",
            "origin",
            "https://github.com/contributor/dotfiles.git",
        );
        const head = await advancePullRequest(harness);
        expect(await launchReview(harness, () => worktreeHead(harness))).toBe(head);
    });

    // Not the default branch, so only the pull request names it.
    const mergeNewerRelease = async (harness: Harness): Promise<string> => {
        const { author } = harness;
        await git(harness, author, "checkout", "-qb", "release", "main");
        const base = await commitFile(harness, author, "merged-by-others.txt");
        await git(harness, author, "push", "-q", "origin", "release");
        await git(harness, author, "checkout", "-q", "feature/login-redirect");
        await git(harness, author, "merge", "-q", "--no-edit", "release");
        await pushPullRequest(harness);
        const fixture = await readFixture(harness);
        fixture.metadata!.baseRefName = "release";
        await writeFixture(harness, fixture);
        return base;
    };
    const originRelease = (harness: Harness) =>
        git(harness, harness.worktree, "rev-parse", "refs/remotes/origin/release");

    test("takes the base from the pull request's repository when origin is a fork", async () => {
        const harness = await setup();
        await git(harness, harness.author, "push", "-q", "origin", "main:refs/heads/release");
        const fork = path.join(harness.root, "github.com", "contributor", "dotfiles.git");
        await git(harness, harness.root, "clone", "-q", "--bare", harness.remote, fork);
        await git(harness, harness.repo, "remote", "rename", "origin", "upstream");
        await git(
            harness,
            harness.repo,
            "remote",
            "add",
            "origin",
            "https://github.com/contributor/dotfiles.git",
        );
        const base = await mergeNewerRelease(harness);
        expect(await launchReview(harness, () => originRelease(harness))).toBe(base);
    });

    test("starts a review in a clone with no origin remote", async () => {
        const harness = await setup();
        await git(harness, harness.repo, "remote", "rename", "origin", "upstream");
        const base = await mergeNewerRelease(harness);
        expect(await launchReview(harness, () => originRelease(harness))).toBe(base);
    });

    test("stops when the base cannot be read or fetched from a remote other than origin", async () => {
        const harness = await setup();
        await git(harness, harness.repo, "remote", "rename", "origin", "upstream");
        const fixture = await readFixture(harness);
        const cases = [
            { base: undefined, diagnostic: "Unable to read the base branch" },
            { base: "deleted", diagnostic: "Unable to refresh the base branch from upstream" },
        ];
        for (const { base, diagnostic } of cases) {
            fixture.metadata!.baseRefName = base;
            await writeFixture(harness, {
                ...(await readFixture(harness)),
                metadata: fixture.metadata,
            });
            const result = await run(harness, "review");
            expect(result.exitCode).toBe(1);
            expect(result.stderr).toContain(diagnostic);
            expect((await readFixture(harness)).starts ?? 0).toBe(0);
        }
    });

    test("does not need the base's name when origin and another remote both host the pull request", async () => {
        const harness = await setup();
        await git(
            harness,
            harness.repo,
            "remote",
            "add",
            "github",
            "https://github.com/owner/dotfiles.git",
        );
        const fixture = await readFixture(harness);
        delete fixture.metadata!.baseRefName;
        await writeFixture(harness, fixture);
        const head = await advancePullRequest(harness);
        expect(await launchReview(harness, () => worktreeHead(harness))).toBe(head);
    });

    const serveOverSsh = async (harness: Harness): Promise<void> => {
        const ssh = path.join(harness.bin, "ssh-fixture");
        await writeFile(ssh, `#!/bin/sh\ncd "$GHD_AOE_TEST_HOSTS/\${1#*@}" && eval "$2"\n`);
        await chmod(ssh, 0o755);
        Object.assign(harness.env, {
            GHD_AOE_TEST_HOSTS: harness.root,
            GIT_ALLOW_PROTOCOL: "file:ssh",
            GIT_SSH: ssh,
            GIT_SSH_VARIANT: "simple",
        });
        delete harness.env.GIT_SSH_COMMAND;
    };

    test("does not need the base's name when origin hosts the pull request through an SSH host alias", async () => {
        const harness = await setup({ failures: { gh: true } });
        await serveOverSsh(harness);
        const { author, repo, root } = harness;
        await symlink("github.com", path.join(root, "github-alias"));
        await git(
            harness,
            repo,
            "remote",
            "set-url",
            "origin",
            "git@github-alias:owner/dotfiles.git",
        );
        await git(harness, repo, "remote", "add", "github", "git@github.com:owner/dotfiles.git");
        await git(harness, author, "checkout", "-q", "main");
        const base = await commitFile(harness, author, "merged-by-others.txt");
        await git(harness, author, "push", "-q", "origin", "main");
        expect(
            await launchReview(harness, () =>
                git(harness, harness.worktree, "rev-parse", "refs/remotes/origin/main"),
            ),
        ).toBe(base);
    });

    test("fetches the pull request from the remote on its host when two hosts share its name", async () => {
        const harness = await setup();
        await serveOverSsh(harness);
        harness.env.GH_HOST = "git.example";
        const { author, repo } = harness;
        const hosted = path.join(harness.root, "git.example", "owner", "dotfiles.git");
        await git(harness, harness.root, "clone", "-q", "--bare", harness.remote, hosted);
        // SSH URLs, because git remote -v would print the insteadOf path of an HTTPS one.
        await git(
            harness,
            repo,
            "remote",
            "set-url",
            "origin",
            "git@github.com:owner/dotfiles.git",
        );
        await git(harness, repo, "remote", "add", "upstream", "git@git.example:owner/dotfiles.git");
        const opened = await git(harness, author, "rev-parse", "HEAD");
        await advancePullRequest(harness);
        await git(harness, author, "reset", "-q", "--hard", opened);
        const head = await commitFile(harness, author, "pushed-to-git-example.txt");
        await git(harness, author, "push", "-q", hosted, "HEAD:refs/pull/123/head");

        await launchReview(harness, () => worktreeHead(harness));
        const files = await git(harness, harness.worktree, "ls-files");
        expect(files.split("\n")).toContain("pushed-to-git-example.txt");
        expect(files.split("\n")).not.toContain("pushed-later.txt");
        expect(await worktreeHead(harness)).toBe(head);
    });

    // Worktrunk fetches only the pull request's branch, so origin/main can be older than the
    // main that branch already contains.
    test("refreshes the base branch before starting a review", async () => {
        const harness = await setup();
        const { author, worktree } = harness;
        await git(harness, author, "checkout", "-q", "main");
        await commitFile(harness, author, "merged-by-others.txt");
        await git(harness, author, "push", "-q", "origin", "main");
        await git(harness, author, "checkout", "-q", "feature/login-redirect");
        await git(harness, author, "merge", "-q", "--no-edit", "main");
        await pushPullRequest(harness);
        await git(harness, worktree, "fetch", "-q", "origin", "feature/login-redirect");
        await git(harness, worktree, "merge", "-q", "--ff-only", "FETCH_HEAD");
        expect(
            await launchReview(harness, () =>
                git(harness, worktree, "diff", "--name-only", "origin/main...HEAD"),
            ),
        ).toBe("login.txt");
    });

    test("reviews a worktree that is ahead of the pull request as it is", async () => {
        const harness = await setup();
        const head = await commitFile(harness, harness.worktree, "unpushed.txt");
        expect(await launchReview(harness, () => worktreeHead(harness))).toBe(head);
    });

    test("stops without changing a worktree that diverged from the pull request", async () => {
        const harness = await setup();
        await advancePullRequest(harness);
        const head = await commitFile(harness, harness.worktree, "unpushed.txt");
        await writeFile(path.join(harness.worktree, "login.txt"), "uncommitted\n");
        const result = await run(harness, "review");
        expect(result.exitCode).toBe(1);
        expect(result.stderr.trim()).not.toBe("");
        expect((await readFixture(harness)).starts ?? 0).toBe(0);
        expect(await worktreeHead(harness)).toBe(head);
        expect(await git(harness, harness.worktree, "status", "--porcelain")).toBe("M login.txt");
        expect(await readFile(path.join(harness.worktree, "login.txt"), "utf8")).toBe(
            "uncommitted\n",
        );
    });

    test("stops when the pull request cannot be fetched", async () => {
        const harness = await setup();
        await rm(harness.remote, { recursive: true });
        const result = await run(harness, "review");
        expect(result.exitCode).toBe(1);
        expect(result.stderr.trim()).not.toBe("");
        expect((await readFixture(harness)).starts ?? 0).toBe(0);
    });

    test("leaves the worktree of a running or resumed review unchanged", async () => {
        const harness = await setup();
        expect((await run(harness, "review")).exitCode).toBe(0);
        const head = await worktreeHead(harness);
        await advancePullRequest(harness);
        expect((await run(harness, "review")).stdout).toContain("running");
        expect(await worktreeHead(harness)).toBe(head);

        const fixture = await readFixture(harness);
        fixture.runtime = [];
        await writeFixture(harness, fixture);
        expect((await run(harness, "review")).stdout).toContain("resumed");
        expect(await worktreeHead(harness)).toBe(head);
    });

    test("leaves the worktree of a normal session unchanged", async () => {
        const harness = await setup();
        const head = await worktreeHead(harness);
        await advancePullRequest(harness);
        expect((await run(harness)).exitCode).toBe(0);
        expect(await worktreeHead(harness)).toBe(head);
    });
});

describe("opt-in Haiku benchmark", () => {
    test("reports startup-inclusive validity and never creates a session", async () => {
        const harness = await setup();
        const child = Bun.spawn(
            ["bun", benchmark, "--repo", "owner/dotfiles", "--pr", "123", "--profile", "main"],
            {
                env: { ...harness.env, GHD_AOE_RUN_HAIKU_BENCHMARK: "1" },
                stdout: "pipe",
                stderr: "pipe",
            },
        );
        const [exitCode, stdout] = await Promise.all([
            child.exited,
            new Response(child.stdout).text(),
            new Response(child.stderr).text(),
        ]);
        expect(exitCode).toBe(0);
        expect(JSON.parse(stdout)).toMatchObject({
            deadlineMs: 10_000,
            completedWithinDeadline: true,
            outputValid: true,
            timedOut: false,
            usedFallback: false,
            cleanup: "inference process exited",
        });
        expect(
            (await calls(harness)).some(
                (call) => call.command === "aoe" && call.args.includes("add"),
            ),
        ).toBe(false);
    });
});

describe("gh-dash integration", () => {
    test("renders queue and background-review bindings without attachment or hook trust", async () => {
        const config = await readFile(
            path.join(repositoryRoot, "dot_config", "gh-dash", "config.yml"),
            "utf8",
        );
        expect(config).toContain(
            'ghd-aoe --repo-path "{{.RepoPath}}" --repo "{{.RepoName}}" --pr "{{.PrNumber}}" --mode normal',
        );
        expect(config).toContain(
            'ghd-aoe --repo-path "{{.RepoPath}}" --repo "{{.RepoName}}" --pr "{{.PrNumber}}" --mode review',
        );
        expect(config).not.toContain("{{.Title}}");
        expect(config).not.toContain("--trust-hooks");
        expect(config).not.toContain("tmux split-window -h 'ghd-aoe");
    });

    test("documents naming, timeout fallback, and review reuse", async () => {
        const manual = await readFile(path.join(repositoryRoot, "docs", "manual.html"), "utf8");
        const renderedText = manual.replace(/\s+/g, " ");
        expect(renderedText).toContain("Haiku selects");
        expect(renderedText).toContain("10-second timeout");
        expect(renderedText).toContain("Review - &lt;title&gt;");
        expect(renderedText).toContain("without repeating");
        expect(renderedText).toContain(
            "Restores trashed or archived sessions before reuse, preserving their conversation.",
        );
        expect(renderedText).toContain(
            "Restores trashed or archived sessions before starting or resuming the review.",
        );
    });
});
