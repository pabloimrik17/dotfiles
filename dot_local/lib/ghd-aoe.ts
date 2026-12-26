import { spawn } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import {
    chmod,
    mkdir,
    readdir,
    readFile,
    realpath,
    rename,
    rm,
    stat,
    writeFile,
} from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";

export const DEFAULT_INFERENCE_TIMEOUT_MS = 10_000;
export const DEFAULT_COMMAND_TIMEOUT_MS = 30_000;
export const WORKTREE_COMMAND_TIMEOUT_MS = 120_000;
const REVIVE_SETTLE_TIMEOUT_MS = 5_000;
const REVIVE_POLL_INTERVAL_MS = 250;
const REVIEW_PLUGIN = "autonomous@daily-agentic-task-force";

type Modality = "normal" | "review";

export interface CliOptions {
    repoPath: string;
    repository: string;
    prNumber: number;
    modality: Modality;
    profile?: string;
}

export interface ProcessResult {
    exitCode: number;
    stdout: string;
    stderr: string;
    timedOut: boolean;
}

interface RunOptions {
    cwd?: string;
    env?: NodeJS.ProcessEnv;
    timeoutMs?: number;
}

export type ProcessRunner = (
    command: string,
    args: string[],
    options?: RunOptions,
) => Promise<ProcessResult>;

interface PullRequestMetadata {
    title: string;
    body: string;
    headRefName: string;
    baseRefName?: string;
    url?: string;
}

interface AoEGroup {
    name?: string;
    path: string;
    children?: AoEGroup[];
}

interface AoESession {
    id: string;
    title: string;
    path: string;
    group?: string;
    profile?: string;
    tool?: string;
    state?: string;
}

interface SessionDetail extends AoESession {
    status?: string;
    agent_session_id?: string | null;
}

interface ClaudePlugin {
    id?: string;
    scope?: string;
    enabled?: boolean;
    projectPath?: string;
}

export interface NamingChoice {
    group: string;
    baseTitle: string;
}

interface Association {
    id: string;
    modality: Modality;
    worktree: string;
    reviewRef?: string;
    launchState?: "registered" | "started";
    conversationId?: string;
}

interface PendingCreation {
    modality: Modality;
    worktree: string;
    title: string;
    group: string;
    reviewRef: string;
}

interface StateRecord {
    version: 1;
    identity: {
        profile: string;
        repository: string;
        prNumber: number;
    };
    naming?: NamingChoice;
    associations: Partial<Record<Modality, Association>>;
    pending?: PendingCreation;
}

export interface InferenceResult {
    choice?: NamingChoice;
    durationMs: number;
    timedOut: boolean;
    diagnostic?: string;
}

export interface IntegrationResult {
    id: string;
    created: boolean;
    action: "queued" | "running" | "started" | "resumed";
    title: string;
    group: string;
}

function usage(): string {
    return [
        "Usage: ghd-aoe --repo-path <path> --repo <[host/]owner/repo> --pr <number> --mode <normal|review> [--profile <name>]",
        "",
        "  normal  Register or reuse the PR session without starting it.",
        "  review  Register and start, leave running, or resume the PR review.",
    ].join("\n");
}

export function parseCliArgs(args: string[]): CliOptions {
    const values = new Map<string, string>();
    for (let index = 0; index < args.length; index += 1) {
        const argument = args[index];
        if (argument === "--help" || argument === "-h") {
            throw new Error(usage());
        }
        if (!argument?.startsWith("--")) {
            throw new Error(`Unexpected argument: ${argument ?? ""}\n${usage()}`);
        }
        const value = args[index + 1];
        if (!value || value.startsWith("--")) {
            throw new Error(`Missing value for ${argument}\n${usage()}`);
        }
        values.set(argument, value);
        index += 1;
    }

    const repoPath = values.get("--repo-path");
    const repository = values.get("--repo");
    const prText = values.get("--pr");
    const modality = values.get("--mode");
    const allowed = new Set(["--repo-path", "--repo", "--pr", "--mode", "--profile"]);
    const unknown = [...values.keys()].find((key) => !allowed.has(key));
    if (unknown) throw new Error(`Unknown option: ${unknown}\n${usage()}`);
    if (!repoPath || !repository || !prText || !modality) {
        throw new Error(`Missing required arguments\n${usage()}`);
    }
    if (!/^[1-9]\d*$/.test(prText) || !Number.isSafeInteger(Number(prText))) {
        throw new Error(`Invalid pull request number: ${prText}`);
    }
    if (modality !== "normal" && modality !== "review") {
        throw new Error(`Invalid mode: ${modality}`);
    }
    validateRepository(repository);
    const profile = values.get("--profile");
    if (profile !== undefined) validateProfile(profile);

    return {
        repoPath,
        repository,
        prNumber: Number(prText),
        modality,
        profile,
    };
}

function validateRepository(repository: string): void {
    const trimmed = repository.replace(/\.git$/, "");
    const parts = trimmed.split("/");
    if (
        (parts.length !== 2 && parts.length !== 3) ||
        parts.some((part) => !/^[A-Za-z0-9_.-]+$/.test(part))
    ) {
        throw new Error(`Invalid repository identity: ${repository}`);
    }
}

function validateProfile(profile: string): void {
    if (!profile || /[\0\r\n]/.test(profile)) {
        throw new Error("Invalid AoE profile");
    }
}

// gh-dash renders {{.RepoPath}} from repoPaths, which keeps a literal `~`, and the
// quoted keybinding stops the shell from expanding it.
function expandHome(input: string, env: NodeJS.ProcessEnv): string {
    if (input !== "~" && !input.startsWith("~/")) return input;
    const home = env.HOME || homedir();
    return input === "~" ? home : path.join(home, input.slice(2));
}

async function validateDirectory(input: string, label: string): Promise<string> {
    if (/\0|\r|\n/.test(input)) throw new Error(`Invalid ${label}`);
    const resolved = await realpath(input).catch(() => "");
    if (!resolved) throw new Error(`${label} does not exist: ${input}`);
    const details = await stat(resolved);
    if (!details.isDirectory()) throw new Error(`${label} is not a directory: ${input}`);
    return resolved;
}

export const runProcess: ProcessRunner = async (command, args, options = {}) => {
    return await new Promise<ProcessResult>((resolve) => {
        const timed = options.timeoutMs !== undefined;
        const child = spawn(command, args, {
            cwd: options.cwd,
            env: options.env ?? process.env,
            detached: timed,
            stdio: ["ignore", "pipe", "pipe"],
        });
        let stdout = "";
        let stderr = "";
        let settled = false;
        let timer: ReturnType<typeof setTimeout> | undefined;

        child.stdout?.setEncoding("utf8");
        child.stderr?.setEncoding("utf8");
        child.stdout?.on("data", (chunk) => (stdout += chunk));
        child.stderr?.on("data", (chunk) => (stderr += chunk));

        const finish = (result: ProcessResult) => {
            if (settled) return;
            settled = true;
            if (timer) clearTimeout(timer);
            resolve(result);
        };

        child.on("error", (error) =>
            finish({ exitCode: 127, stdout, stderr: `${stderr}${error.message}`, timedOut: false }),
        );
        child.on("close", (code, signal) =>
            finish({
                exitCode: code ?? (signal ? 128 : 1),
                stdout,
                stderr,
                timedOut: false,
            }),
        );

        if (options.timeoutMs !== undefined) {
            timer = setTimeout(() => {
                if (child.pid) {
                    try {
                        process.kill(-child.pid, "SIGKILL");
                    } catch {
                        child.kill("SIGKILL");
                    }
                }
                finish({ exitCode: 124, stdout, stderr, timedOut: true });
            }, options.timeoutMs);
        }
    });
};

function commandFailure(label: string, result: ProcessResult): Error {
    if (result.timedOut) return new Error(`${label}: timed out`);
    const detail = result.stderr.trim() || result.stdout.trim() || `exit ${result.exitCode}`;
    return new Error(`${label}: ${detail}`);
}

function parseJson<T>(text: string, label: string): T {
    try {
        return JSON.parse(text) as T;
    } catch {
        throw new Error(`${label} returned invalid JSON`);
    }
}

function stateRoot(env: NodeJS.ProcessEnv): string {
    if (env.GHD_AOE_STATE_HOME) return path.resolve(env.GHD_AOE_STATE_HOME);
    const xdgState = env.XDG_STATE_HOME
        ? path.resolve(env.XDG_STATE_HOME)
        : path.join(env.HOME || homedir(), ".local", "state");
    return path.join(xdgState, "ghd-aoe");
}

function identityHash(profile: string, repository: string, prNumber: number): string {
    return createHash("sha256")
        .update(JSON.stringify([profile, repository.toLowerCase(), prNumber]))
        .digest("hex");
}

export function getRecordPath(
    root: string,
    profile: string,
    repository: string,
    prNumber: number,
): string {
    return path.join(root, "records", `${identityHash(profile, repository, prNumber)}.json`);
}

export function getReviewMarkerPath(root: string, instanceId: string): string {
    if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(instanceId)) {
        throw new Error(`Invalid AoE session ID: ${instanceId}`);
    }
    return path.join(root, "reviews", `${instanceId}.json`);
}

async function atomicJsonWrite(file: string, value: unknown): Promise<void> {
    const directory = path.dirname(file);
    await mkdir(directory, { recursive: true, mode: 0o700 });
    await chmod(directory, 0o700);
    const temporary = `${file}.${process.pid}.${randomUUID()}.tmp`;
    await writeFile(temporary, `${JSON.stringify(value, null, 2)}\n`, { mode: 0o600 });
    await chmod(temporary, 0o600);
    await rename(temporary, file);
    await chmod(file, 0o600);
}

async function loadRecord(file: string): Promise<StateRecord | undefined> {
    try {
        return parseJson<StateRecord>(await readFile(file, "utf8"), "State record");
    } catch (error) {
        if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined;
        throw error;
    }
}

async function acquireLock(
    root: string,
    key: string,
    timeoutMs = 30_000,
): Promise<() => Promise<void>> {
    const directory = path.join(root, "locks");
    await mkdir(directory, { recursive: true, mode: 0o700 });
    await chmod(directory, 0o700);
    const lock = path.join(directory, `${key}.lock`);
    const started = Date.now();
    const nonce = randomUUID();

    while (true) {
        try {
            await writeFile(lock, `${JSON.stringify({ pid: process.pid, nonce })}\n`, {
                flag: "wx",
                mode: 0o600,
            });
            return async () => {
                try {
                    const current = parseJson<{ pid?: number; nonce?: string }>(
                        await readFile(lock, "utf8"),
                        "Lock",
                    );
                    if (current.pid === process.pid && current.nonce === nonce) {
                        await rm(lock, { force: true });
                    }
                } catch (error) {
                    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
                }
            };
        } catch (error) {
            if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
        }

        let owner: { pid?: number; nonce?: string } | undefined;
        let observed = "";
        try {
            observed = await readFile(lock, "utf8");
            owner = parseJson<{ pid?: number; nonce?: string }>(observed, "Lock");
        } catch {
            owner = undefined;
        }
        if (owner?.pid && owner.nonce && !processIsAlive(owner.pid)) {
            const reclaimed = `${lock}.${process.pid}.${randomUUID()}.reclaim`;
            try {
                await rename(lock, reclaimed);
            } catch (error) {
                if ((error as NodeJS.ErrnoException).code === "ENOENT") continue;
                throw error;
            }
            const claimed = await readFile(reclaimed, "utf8").catch(() => "");
            if (claimed === observed) {
                await rm(reclaimed, { force: true });
                continue;
            }
            try {
                await rename(reclaimed, lock);
            } catch {
                await rm(reclaimed, { force: true });
            }
        }
        if (Date.now() - started >= timeoutMs) {
            throw new Error("Another ghd-aoe operation is still active for this pull request");
        }
        await Bun.sleep(25);
    }
}

function processIsAlive(pid: number): boolean {
    try {
        process.kill(pid, 0);
        return true;
    } catch (error) {
        return (error as NodeJS.ErrnoException).code === "EPERM";
    }
}

function repositoryParts(repository: string): string[] {
    return repository.replace(/\.git$/, "").split("/");
}

function reviewReference(repository: string, prNumber: number): string {
    const parts = repositoryParts(repository);
    return `${parts.slice(-2).join("/")}#${prNumber}`;
}

function repositorySlug(repository: string): string {
    return repositoryParts(repository).at(-1) ?? repository;
}

function repositoryWithHost(repository: string, env: NodeJS.ProcessEnv): string {
    const normalized = repository.replace(/\.git$/, "");
    if (repositoryParts(normalized).length === 3) return normalized;
    const host = env.GH_HOST || "github.com";
    return /^[A-Za-z0-9.-]+$/.test(host) ? host + "/" + normalized : normalized;
}

async function resolveProfile(
    explicit: string | undefined,
    env: NodeJS.ProcessEnv,
    runner: ProcessRunner,
): Promise<string> {
    const selected = explicit || env.AGENT_OF_EMPIRES_PROFILE;
    if (selected) {
        validateProfile(selected);
        return selected;
    }
    const result = await runner("aoe", ["profile", "default"], {
        env,
        timeoutMs: DEFAULT_COMMAND_TIMEOUT_MS,
    });
    if (result.exitCode !== 0) throw commandFailure("Unable to resolve AoE profile", result);
    const match = result.stdout.match(/Default profile:\s*(.+?)\s*$/m);
    if (!match?.[1]) throw new Error("Unable to resolve AoE profile from aoe output");
    validateProfile(match[1]);
    return match[1];
}

async function prepareWorktree(
    repoPath: string,
    prNumber: number,
    env: NodeJS.ProcessEnv,
    runner: ProcessRunner,
): Promise<string> {
    const result = await runner(
        "wt",
        ["-C", repoPath, "switch", `pr:${prNumber}`, "-x", "pwd", "--", "-P"],
        { env, timeoutMs: WORKTREE_COMMAND_TIMEOUT_MS },
    );
    if (result.exitCode !== 0) throw commandFailure("Worktree preparation failed", result);
    const outputPath = result.stdout
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .at(-1);
    if (!outputPath) throw new Error("Worktree preparation failed: Worktrunk returned no path");
    return await validateDirectory(outputPath, "Worktrunk worktree");
}

async function fetchMetadata(
    repository: string,
    prNumber: number,
    repoPath: string,
    env: NodeJS.ProcessEnv,
    runner: ProcessRunner,
): Promise<PullRequestMetadata | undefined> {
    const result = await runner(
        "gh",
        [
            "pr",
            "view",
            String(prNumber),
            "--repo",
            repository,
            "--json",
            "title,body,headRefName,baseRefName,url",
        ],
        { cwd: repoPath, env, timeoutMs: DEFAULT_COMMAND_TIMEOUT_MS },
    );
    if (result.exitCode !== 0) {
        console.error(
            result.timedOut
                ? "ghd-aoe: GitHub metadata timed out; using deterministic fallback"
                : "ghd-aoe: GitHub metadata unavailable; using deterministic fallback",
        );
        return undefined;
    }
    try {
        const parsed = parseJson<Partial<PullRequestMetadata>>(result.stdout, "gh pr view");
        if (typeof parsed.title !== "string") return undefined;
        return {
            title: parsed.title,
            body: typeof parsed.body === "string" ? parsed.body : "",
            headRefName: typeof parsed.headRefName === "string" ? parsed.headRefName : "",
            baseRefName: typeof parsed.baseRefName === "string" ? parsed.baseRefName : undefined,
            url: typeof parsed.url === "string" ? parsed.url : undefined,
        };
    } catch {
        console.error("ghd-aoe: GitHub metadata was invalid; using deterministic fallback");
        return undefined;
    }
}

function aoeArgs(profile: string, ...args: string[]): string[] {
    return ["--profile", profile, ...args];
}

function shellQuote(value: string): string {
    return `'${value.replaceAll("'", "'\\''")}'`;
}

function shellWord(value: string): string {
    return /^[A-Za-z0-9_./:@-]+$/.test(value) ? value : shellQuote(value);
}

async function listSessions(
    profile: string,
    env: NodeJS.ProcessEnv,
    runner: ProcessRunner,
): Promise<AoESession[]> {
    const result = await runner("aoe", aoeArgs(profile, "list", "--json"), {
        env,
        timeoutMs: DEFAULT_COMMAND_TIMEOUT_MS,
    });
    if (result.exitCode !== 0) throw commandFailure("Unable to list AoE sessions", result);
    const sessions = parseJson<AoESession[]>(result.stdout, "aoe list");
    if (!Array.isArray(sessions)) throw new Error("aoe list returned an incompatible JSON shape");
    return sessions;
}

async function listGroups(
    profile: string,
    env: NodeJS.ProcessEnv,
    runner: ProcessRunner,
): Promise<string[]> {
    const result = await runner("aoe", aoeArgs(profile, "group", "list", "--json"), {
        env,
        timeoutMs: DEFAULT_COMMAND_TIMEOUT_MS,
    });
    if (result.exitCode !== 0) throw commandFailure("Unable to list AoE groups", result);
    const groups = parseJson<AoEGroup[]>(result.stdout, "aoe group list");
    if (!Array.isArray(groups))
        throw new Error("aoe group list returned an incompatible JSON shape");
    const paths: string[] = [];
    const visit = (entries: AoEGroup[]) => {
        for (const group of entries) {
            if (typeof group.path === "string" && group.path) paths.push(group.path);
            if (Array.isArray(group.children)) visit(group.children);
        }
    };
    visit(groups);
    return paths;
}

function comparableName(value: string): string {
    return value
        .normalize("NFKD")
        .replace(/[\/_-]+/g, " ")
        .replace(/[^A-Za-z0-9 ]+/g, "")
        .replace(/\s+/g, " ")
        .trim()
        .toLowerCase();
}

export function humanizeRepository(repository: string): string {
    const words = repositorySlug(repository)
        .replace(/[_.-]+/g, " ")
        .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
        .replace(/\s+/g, " ")
        .trim()
        .toLowerCase();
    return words ? words[0]!.toUpperCase() + words.slice(1) : "Repository";
}

function stripConventionalPrefix(title: string): string {
    return title.replace(
        /^\s*(?:build|chore|ci|docs|feat|fix|perf|refactor|revert|style|test)(?:\([^\r\n)]*\))?!?:\s*/i,
        "",
    );
}

function isUsableEnglishLabel(value: string): boolean {
    if (!/[A-Za-z]/.test(value)) return false;
    return ![...value].some(
        (character) => /[^\x00-\x7F]/.test(character) && /\p{Letter}/u.test(character),
    );
}

export function normalizeTitle(input: string): string | undefined {
    const withoutPrefix = stripConventionalPrefix(input)
        .replace(/^\s*review\s*[-:]\s*/i, "")
        .replace(/\s+/g, " ")
        .trim();
    if (!withoutPrefix || !isUsableEnglishLabel(withoutPrefix)) return undefined;
    const words = withoutPrefix.match(/[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g)?.slice(0, 4);
    if (!words?.length || !words.some((word) => /[A-Za-z]/.test(word))) return undefined;
    const lowered = words.join(" ").toLowerCase();
    return lowered.replace(/[a-z]/, (letter) => letter.toUpperCase());
}

export function fallbackNaming(
    repository: string,
    prNumber: number,
    groups: string[],
    metadata?: PullRequestMetadata,
): NamingChoice {
    const target = comparableName(repositorySlug(repository));
    const matches = groups.filter(
        (group) => comparableName(group.split("/").at(-1) ?? group) === target,
    );
    const group = matches.length === 1 ? matches[0]! : humanizeRepository(repository);
    const baseTitle = metadata ? normalizeTitle(metadata.title) : undefined;
    return { group, baseTitle: baseTitle ?? `Pull request ${prNumber}` };
}

function parseInferenceChoice(
    output: string,
    repository: string,
    groups: string[],
): NamingChoice | undefined {
    let candidate = output.trim();
    const fence = candidate.match(/^```(?:json)?\s*\n?([\s\S]*?)\n?```$/i);
    if (fence?.[1]) candidate = fence[1].trim();
    let parsed: { group?: unknown; title?: unknown };
    try {
        parsed = JSON.parse(candidate) as { group?: unknown; title?: unknown };
    } catch {
        return undefined;
    }
    if (typeof parsed.group !== "string" || typeof parsed.title !== "string") return undefined;
    const humanized = humanizeRepository(repository);
    let group: string | undefined;
    if (groups.includes(parsed.group)) group = parsed.group;
    else if (comparableName(parsed.group) === comparableName(humanized)) group = humanized;
    const baseTitle = normalizeTitle(parsed.title);
    return group && baseTitle ? { group, baseTitle } : undefined;
}

function inferencePrompt(
    repository: string,
    groups: string[],
    metadata: PullRequestMetadata,
): string {
    const input = JSON.stringify({
        repository,
        groups,
        pullRequest: {
            title: metadata.title,
            body: metadata.body,
            headBranch: metadata.headRefName,
        },
    });
    return [
        "Choose a project group from the supplied exact group paths when one clearly matches the repository; otherwise use a natural human-readable name for the repository slug.",
        "Summarize the pull request purpose as an English title of at most four words, preferably three or four. Return only JSON with string fields group and title. Do not inspect a diff or use tools.",
        input,
    ].join("\n");
}

function claudeBinary(env: NodeJS.ProcessEnv): string {
    return env.GHD_AOE_CLAUDE_BIN || path.join(env.HOME || homedir(), ".local", "bin", "claude");
}

export async function inferNaming(options: {
    repository: string;
    groups: string[];
    metadata: PullRequestMetadata;
    cwd: string;
    env?: NodeJS.ProcessEnv;
    runner?: ProcessRunner;
    timeoutMs?: number;
}): Promise<InferenceResult> {
    const env = { ...process.env, ...options.env, MAX_THINKING_TOKENS: "0" };
    const runner = options.runner ?? runProcess;
    const args = [
        "-p",
        "--model",
        "haiku",
        "--safe-mode",
        "--tools",
        "",
        "--disable-slash-commands",
        "--no-session-persistence",
        "--permission-mode",
        "dontAsk",
        "--permission-prompts",
        "none",
        "--strict-mcp-config",
        "--mcp-config",
        '{"mcpServers":{}}',
        "--effort",
        "low",
        "--output-format",
        "text",
        inferencePrompt(options.repository, options.groups, options.metadata),
    ];
    const started = performance.now();
    const result = await runner(claudeBinary(env), args, {
        cwd: options.cwd,
        env,
        timeoutMs: options.timeoutMs ?? DEFAULT_INFERENCE_TIMEOUT_MS,
    });
    const durationMs = performance.now() - started;
    if (result.timedOut) {
        return { durationMs, timedOut: true, diagnostic: "Haiku naming timed out; using fallback" };
    }
    if (result.exitCode !== 0) {
        const detail = result.stderr.trim();
        return {
            durationMs,
            timedOut: false,
            diagnostic: detail
                ? `Haiku naming failed: ${detail}; using fallback`
                : "Haiku naming failed; using fallback",
        };
    }
    const choice = parseInferenceChoice(result.stdout, options.repository, options.groups);
    return choice
        ? { choice, durationMs, timedOut: false }
        : {
              durationMs,
              timedOut: false,
              diagnostic: "Haiku naming output was invalid; using fallback",
          };
}

async function canonicalComparablePath(input: string): Promise<string> {
    return await realpath(input).catch(() => path.resolve(input));
}

async function sessionsAtWorktree(sessions: AoESession[], worktree: string): Promise<AoESession[]> {
    const matches: AoESession[] = [];
    for (const session of sessions) {
        if (typeof session.path !== "string") continue;
        if ((await canonicalComparablePath(session.path)) === worktree) matches.push(session);
    }
    return matches;
}

async function recoverAssociation(
    record: StateRecord,
    modality: Modality,
    sessions: AoESession[],
    worktree: string,
    legacyTitle: string,
    wasStarted: (association: Association) => Promise<boolean>,
): Promise<Association | undefined> {
    const current = record.associations[modality];
    if (current) {
        const byId = sessions.find((session) => session.id === current.id);
        const sessionPath = byId && (await canonicalComparablePath(byId.path));
        const moved = sessionPath !== worktree;
        if (sessionPath && (!moved || (await wasStarted(current)))) {
            if (moved) current.launchState = "started";
            current.worktree = sessionPath;
            return current;
        }
        delete record.associations[modality];
    }

    const atWorktree = await sessionsAtWorktree(sessions, worktree);
    const pending = record.pending?.modality === modality ? record.pending : undefined;
    if (pending) {
        const matches = atWorktree.filter(
            (session) => session.title === pending.title && (session.group ?? "") === pending.group,
        );
        if (matches.length > 1) throw new Error("AoE registration recovery is ambiguous");
        if (matches.length === 1) {
            const association: Association = {
                id: matches[0]!.id,
                modality,
                worktree,
                reviewRef: pending.reviewRef,
                launchState: "registered",
            };
            record.associations[modality] = association;
            delete record.pending;
            return association;
        }
    }

    let legacy = atWorktree.filter((session) => session.title === legacyTitle);
    if (legacy.length === 0 && modality === "review") {
        legacy = sessions.filter((session) => session.title === legacyTitle);
    }
    if (legacy.length > 1) throw new Error("Legacy AoE session recovery is ambiguous");
    if (legacy.length === 1) {
        const association: Association = {
            id: legacy[0]!.id,
            modality,
            worktree: await canonicalComparablePath(legacy[0]!.path),
            // The old F key registered with `aoe add -l`, so its review has already launched.
            launchState: modality === "review" ? "started" : "registered",
        };
        record.associations[modality] = association;
        return association;
    }
    return undefined;
}

function sessionForAssociation(sessions: AoESession[], association: Association): AoESession {
    const session = sessions.find((candidate) => candidate.id === association.id);
    if (!session) throw new Error(`AoE session disappeared during operation: ${association.id}`);
    return session;
}

function reviveSettleTimeout(env: NodeJS.ProcessEnv): number {
    const value = Number(env.GHD_AOE_REVIVE_TIMEOUT_MS);
    return Number.isInteger(value) && value > 0 ? value : REVIVE_SETTLE_TIMEOUT_MS;
}

async function reviveSession(
    session: AoESession,
    profile: string,
    env: NodeJS.ProcessEnv,
    runner: ProcessRunner,
): Promise<AoESession> {
    if (session.state !== "trashed" && session.state !== "archived") return session;

    const id = session.id;
    const transition = async (operation: "restore" | "unarchive"): Promise<AoESession> => {
        const result = await runner("aoe", aoeArgs(profile, "session", operation, id), {
            env,
            timeoutMs: DEFAULT_COMMAND_TIMEOUT_MS,
        });
        if (result.exitCode !== 0) {
            throw commandFailure(`Unable to ${operation} AoE session ${id}`, result);
        }
        const verify = async (): Promise<SessionDetail> => {
            try {
                return await showSession(profile, id, env, runner);
            } catch (error) {
                throw new Error(
                    `Unable to verify AoE session ${id} after ${operation}: ${error instanceof Error ? error.message : String(error)}`,
                );
            }
        };
        // aoe 1.26 writes restore and unarchive to storage directly, and its daemon
        // reads report the state just left until the daemon catches up (~0.25 s).
        const left = operation === "restore" ? "trashed" : "archived";
        const deadline = Date.now() + reviveSettleTimeout(env);
        let refreshed = await verify();
        while (refreshed.state === left && Date.now() < deadline) {
            await new Promise((resolve) => setTimeout(resolve, REVIVE_POLL_INTERVAL_MS));
            refreshed = await verify();
        }
        if (
            refreshed.state !== "live" &&
            !(operation === "restore" && refreshed.state === "archived")
        ) {
            throw new Error(
                `AoE session ${id} is not live after ${operation} (state: ${refreshed.state ?? "missing"})`,
            );
        }
        return refreshed;
    };

    if (session.state === "trashed") session = await transition("restore");
    if (session.state === "archived") session = await transition("unarchive");
    return session;
}

function claudeShim(env: NodeJS.ProcessEnv): string {
    return (
        env.GHD_AOE_CLAUDE_SHIM ||
        path.join(env.HOME || homedir(), ".local", "bin", "shims", "claude")
    );
}

// aoe records and resumes a conversation only when the command's program is `claude`
// itself, so the shim is selected through PATH instead of by its own path.
function reviewCommand(env: NodeJS.ProcessEnv): string {
    const search = [path.dirname(claudeShim(env)), env.PATH].filter(Boolean).join(path.delimiter);
    return `PATH=${shellQuote(search)} claude`;
}

async function registerSession(options: {
    profile: string;
    modality: Modality;
    worktree: string;
    title: string;
    group: string;
    reviewRef: string;
    stateFile: string;
    record: StateRecord;
    stateRoot: string;
    existingSessions: AoESession[];
    env: NodeJS.ProcessEnv;
    runner: ProcessRunner;
}): Promise<Association> {
    const existingAtWorktree = await sessionsAtWorktree(options.existingSessions, options.worktree);
    if (
        existingAtWorktree.some(
            (session) => session.title === options.title && (session.group ?? "") === options.group,
        )
    ) {
        throw new Error(
            "An unassociated AoE session already uses this title and worktree; refusing identity by display-name collision",
        );
    }
    options.record.pending = {
        modality: options.modality,
        worktree: options.worktree,
        title: options.title,
        group: options.group,
        reviewRef: options.reviewRef,
    };
    await atomicJsonWrite(options.stateFile, options.record);

    const args = aoeArgs(
        options.profile,
        "add",
        options.worktree,
        "--title",
        options.title,
        "--group",
        options.group,
        "--tool",
        "claude",
        "--cmd-override",
        options.modality === "review" ? reviewCommand(options.env) : claudeShim(options.env),
    );
    if (options.modality === "review") {
        args.push("--extra-args", `'/autonomous:review-team ${options.reviewRef}'`);
    }
    const result = await options.runner("aoe", args, {
        env: options.env,
        timeoutMs: DEFAULT_COMMAND_TIMEOUT_MS,
    });
    if (result.exitCode !== 0) throw commandFailure("AoE registration failed", result);

    const sessions = await listSessions(options.profile, options.env, options.runner);
    const atWorktree = await sessionsAtWorktree(sessions, options.worktree);
    const matches = atWorktree.filter(
        (session) => session.title === options.title && (session.group ?? "") === options.group,
    );
    if (matches.length !== 1) {
        throw new Error(
            matches.length > 1
                ? "AoE registration result is ambiguous"
                : "AoE registration succeeded but the new session could not be resolved",
        );
    }
    const association: Association = {
        id: matches[0]!.id,
        modality: options.modality,
        worktree: options.worktree,
        reviewRef: options.modality === "review" ? options.reviewRef : undefined,
        launchState: "registered",
    };
    options.record.associations[options.modality] = association;
    delete options.record.pending;
    await atomicJsonWrite(options.stateFile, options.record);
    return association;
}

async function showSession(
    profile: string,
    id: string,
    env: NodeJS.ProcessEnv,
    runner: ProcessRunner,
): Promise<SessionDetail> {
    const result = await runner("aoe", aoeArgs(profile, "session", "show", id, "--json"), {
        env,
        timeoutMs: DEFAULT_COMMAND_TIMEOUT_MS,
    });
    if (result.exitCode !== 0) throw commandFailure("Unable to inspect AoE session", result);
    return parseJson<SessionDetail>(result.stdout, "aoe session show");
}

async function runningSessionIds(
    profile: string,
    env: NodeJS.ProcessEnv,
    runner: ProcessRunner,
): Promise<Set<string>> {
    const result = await runner("aoe", aoeArgs(profile, "ps", "--json"), {
        env,
        timeoutMs: DEFAULT_COMMAND_TIMEOUT_MS,
    });
    if (result.exitCode !== 0) throw commandFailure("Unable to inspect AoE processes", result);
    const rows = parseJson<Array<{ session?: string }>>(result.stdout, "aoe ps");
    if (!Array.isArray(rows)) throw new Error("aoe ps returned an incompatible JSON shape");
    return new Set(
        rows.map((row) => row.session).filter((id): id is string => typeof id === "string"),
    );
}

async function hasTranscript(conversation: string, env: NodeJS.ProcessEnv): Promise<boolean> {
    if (!/^[A-Za-z0-9-]+$/.test(conversation)) return false;
    const projects = path.join(
        env.CLAUDE_CONFIG_DIR || path.join(env.HOME || homedir(), ".claude"),
        "projects",
    );
    for (const project of await readdir(projects).catch(() => [])) {
        const transcript = path.join(projects, project, `${conversation}.jsonl`);
        if (await stat(transcript).catch(() => undefined)) return true;
    }
    return false;
}

async function writeReviewMarker(
    root: string,
    profile: string,
    association: Association,
    launchState: "registered" | "started",
): Promise<void> {
    await atomicJsonWrite(getReviewMarkerPath(root, association.id), {
        version: 1,
        profile,
        instanceId: association.id,
        worktree: association.worktree,
        reviewRef: association.reviewRef,
        launchState,
        conversationId: association.conversationId,
    });
}

async function reviewMarkerState(root: string, instanceId: string): Promise<string | undefined> {
    try {
        return JSON.parse(await readFile(getReviewMarkerPath(root, instanceId), "utf8"))
            .launchState;
    } catch {
        return undefined;
    }
}

async function reviewWasStarted(
    root: string,
    profile: string,
    association: Association,
    env: NodeJS.ProcessEnv,
    runner: ProcessRunner,
): Promise<boolean> {
    if (association.modality !== "review") return false;
    return (
        association.launchState === "started" ||
        (await reviewMarkerState(root, association.id)) === "started" ||
        Boolean((await showSession(profile, association.id, env, runner)).agent_session_id) ||
        (await runningSessionIds(profile, env, runner)).has(association.id)
    );
}

async function pullRequestRemote(
    worktree: string,
    repository: string,
    env: NodeJS.ProcessEnv,
    runner: ProcessRunner,
): Promise<{ remote: string; originMatches: boolean }> {
    const result = await runner("git", ["-C", worktree, "remote", "-v"], {
        env,
        timeoutMs: DEFAULT_COMMAND_TIMEOUT_MS,
    });
    if (result.exitCode !== 0) throw commandFailure("Unable to list Git remotes", result);
    const parts = repositoryParts(repository);
    const target = parts.slice(-2).join("/").toLowerCase();
    const targetHost = parts.at(-3)?.toLowerCase();
    let sameName: string | undefined;
    const isOrigin = (line: string) => Number(line.startsWith("origin\t"));
    const lines = result.stdout.split(/\r?\n/).sort((a, b) => isOrigin(b) - isOrigin(a));
    for (const line of lines) {
        const [, name, url] = line.match(/^(.+?)\t(.+) \(fetch\)/) ?? [];
        const slug = url
            ?.replace(/\/$/, "")
            .replace(/\.git$/, "")
            .split(/[/:]/)
            .slice(-2)
            .join("/");
        if (!name || slug?.toLowerCase() !== target) continue;
        const host = url?.match(/^(?:[a-z][a-z0-9+.-]*:\/\/)?(?:[^@/]*@)?([^/:]+)/i)?.[1];
        sameName ??= name;
        if (targetHost && host?.toLowerCase() === targetHost) {
            return { remote: name, originMatches: sameName === "origin" };
        }
    }
    return { remote: sameName ?? "origin", originMatches: sameName === "origin" };
}

async function refreshReviewSubject(
    worktree: string,
    identity: StateRecord["identity"],
    baseRefName: string | undefined,
    env: NodeJS.ProcessEnv,
    runner: ProcessRunner,
): Promise<void> {
    const git = (...args: string[]) =>
        runner("git", ["-C", worktree, ...args], {
            env,
            timeoutMs: WORKTREE_COMMAND_TIMEOUT_MS,
        });
    const { remote, originMatches } = await pullRequestRemote(
        worktree,
        identity.repository,
        env,
        runner,
    );
    const label = `pull request #${identity.prNumber}`;
    // An origin that names the repository on another host can be an SSH alias of the same one.
    const baseRemote = !baseRefName && originMatches ? "origin" : remote;
    const baseArgs = ["fetch", baseRemote];
    if (baseRemote !== "origin") {
        if (!baseRefName) {
            throw new Error(`Unable to read the base branch of ${label} from GitHub`);
        }
        // The review team takes its base from origin/<base>, whichever remote hosts the pull
        // request; a fork's own branch can lack commits the pull request already contains.
        baseArgs.push(`+refs/heads/${baseRefName}:refs/remotes/origin/${baseRefName}`);
    }
    const base = await git(...baseArgs);
    if (base.exitCode !== 0) {
        throw commandFailure(`Unable to refresh the base branch from ${baseRemote}`, base);
    }
    const fetched = await git("fetch", remote, `refs/pull/${identity.prNumber}/head`);
    if (fetched.exitCode !== 0) {
        throw commandFailure(`Unable to fetch ${label} from ${remote}`, fetched);
    }
    const contained = await git("merge-base", "--is-ancestor", "FETCH_HEAD", "HEAD");
    if (contained.exitCode === 0) return;
    const merged = await git("merge", "--ff-only", "--no-autostash", "FETCH_HEAD");
    if (merged.exitCode !== 0) {
        throw commandFailure(`Unable to fast-forward ${worktree} to ${label}`, merged);
    }
}

async function requireReviewPlugin(
    worktree: string,
    env: NodeJS.ProcessEnv,
    runner: ProcessRunner,
): Promise<void> {
    const result = await runner(claudeBinary(env), ["plugin", "list", "--json"], {
        cwd: worktree,
        env,
        timeoutMs: DEFAULT_COMMAND_TIMEOUT_MS,
    });
    if (result.exitCode !== 0) throw commandFailure("Unable to list Claude Code plugins", result);
    const plugins = parseJson<ClaudePlugin[]>(result.stdout, "claude plugin list");
    if (!Array.isArray(plugins)) {
        throw new Error("claude plugin list returned an incompatible JSON shape");
    }
    for (const plugin of plugins) {
        if (plugin?.id !== REVIEW_PLUGIN || plugin.enabled !== true) continue;
        if (plugin.scope !== "project" && plugin.scope !== "local") return;
        if (
            typeof plugin.projectPath === "string" &&
            (await canonicalComparablePath(plugin.projectPath)) === worktree
        ) {
            return;
        }
    }
    throw new Error(
        `The review needs the ${REVIEW_PLUGIN} plugin installed and enabled in ${worktree}; run: claude plugin install ${REVIEW_PLUGIN}`,
    );
}

async function manageReview(options: {
    created: boolean;
    profile: string;
    association: Association;
    stateFile: string;
    record: StateRecord;
    stateRoot: string;
    baseRefName?: string;
    env: NodeJS.ProcessEnv;
    runner: ProcessRunner;
}): Promise<"running" | "started" | "resumed"> {
    const detail = await showSession(
        options.profile,
        options.association.id,
        options.env,
        options.runner,
    );
    const running = await runningSessionIds(options.profile, options.env, options.runner);
    const recorded = detail.agent_session_id;
    const conversation =
        recorded && (await hasTranscript(recorded, options.env)) ? recorded : undefined;
    const markerState = await reviewMarkerState(options.stateRoot, options.association.id);
    // F writes the marker before it starts a review, so a conversation without one was
    // started from AoE.
    const wasStarted =
        options.association.launchState === "started" ||
        markerState === "started" ||
        Boolean(recorded && !markerState);

    if (conversation) {
        options.association.conversationId = conversation;
        options.association.launchState = "started";
    }
    if (running.has(options.association.id)) {
        options.association.launchState = "started";
        await atomicJsonWrite(options.stateFile, options.record);
        // Without a transcript the existing marker stands: the shim of a first launch may
        // not have read it yet, and marks the review started itself.
        if (conversation || !markerState) {
            await writeReviewMarker(
                options.stateRoot,
                options.profile,
                options.association,
                "started",
            );
        }
        return "running";
    }
    if (wasStarted && !conversation) {
        await writeReviewMarker(options.stateRoot, options.profile, options.association, "started");
        const purge = aoeArgs(options.profile, "remove", "--purge", options.association.id);
        throw new Error(
            `Cannot resume review ${options.association.id}: its recorded conversation is missing; refusing a fresh replacement; to start a new review, purge the session and press F again: aoe ${purge.map(shellWord).join(" ")}`,
        );
    }
    if (!conversation) {
        if (!options.created) {
            await requireReviewPlugin(options.association.worktree, options.env, options.runner);
        }
        await refreshReviewSubject(
            options.association.worktree,
            options.record.identity,
            options.baseRefName,
            options.env,
            options.runner,
        );
    }

    await atomicJsonWrite(options.stateFile, options.record);
    // The shim in the new pane marks a first launch started, because it refuses a review
    // already marked so and may read the marker only after this returns.
    await writeReviewMarker(
        options.stateRoot,
        options.profile,
        options.association,
        conversation ? "started" : "registered",
    );
    const result = await options.runner(
        "aoe",
        aoeArgs(options.profile, "session", "start", options.association.id),
        { env: options.env, timeoutMs: DEFAULT_COMMAND_TIMEOUT_MS },
    );
    if (result.exitCode !== 0) throw commandFailure("AoE review launch failed", result);

    options.association.launchState = "started";
    const after = await showSession(
        options.profile,
        options.association.id,
        options.env,
        options.runner,
    );
    if (typeof after.agent_session_id === "string" && after.agent_session_id) {
        options.association.conversationId = after.agent_session_id;
    }
    await atomicJsonWrite(options.stateFile, options.record);
    return conversation ? "resumed" : "started";
}

export async function runIntegration(
    cli: CliOptions,
    options: { env?: NodeJS.ProcessEnv; runner?: ProcessRunner } = {},
): Promise<IntegrationResult> {
    const env = { ...process.env, ...options.env };
    const runner = options.runner ?? runProcess;
    const repoPath = await validateDirectory(expandHome(cli.repoPath, env), "repository path");
    const profile = await resolveProfile(cli.profile, env, runner);
    const worktree = await prepareWorktree(repoPath, cli.prNumber, env, runner);
    const metadata = await fetchMetadata(cli.repository, cli.prNumber, repoPath, env, runner);
    const repository = repositoryWithHost(cli.repository, env);
    const root = stateRoot(env);
    const key = identityHash(profile, repository, cli.prNumber);
    const release = await acquireLock(root, key);

    try {
        const stateFile = getRecordPath(root, profile, repository, cli.prNumber);
        const record =
            (await loadRecord(stateFile)) ??
            ({
                version: 1,
                identity: { profile, repository, prNumber: cli.prNumber },
                associations: {},
            } satisfies StateRecord);
        if (
            record.identity.profile !== profile ||
            record.identity.repository.toLowerCase() !== repository.toLowerCase() ||
            record.identity.prNumber !== cli.prNumber
        ) {
            throw new Error("Stored ghd-aoe identity does not match the requested pull request");
        }

        let sessions = await listSessions(profile, env, runner);
        const legacyPrefix = cli.modality === "review" ? "review" : "pr";
        let association = await recoverAssociation(
            record,
            cli.modality,
            sessions,
            worktree,
            `${legacyPrefix} ${reviewReference(repository, cli.prNumber)}`,
            (review) => reviewWasStarted(root, profile, review, env, runner),
        );
        let created = false;

        if (!association) {
            if (cli.modality === "review") await requireReviewPlugin(worktree, env, runner);
            if (!record.naming) {
                const groups = await listGroups(profile, env, runner);
                if (metadata) {
                    const inference = await inferNaming({
                        repository,
                        groups,
                        metadata,
                        cwd: worktree,
                        env,
                        runner,
                    });
                    if (inference.diagnostic) console.error(`ghd-aoe: ${inference.diagnostic}`);
                    record.naming =
                        inference.choice ??
                        fallbackNaming(repository, cli.prNumber, groups, metadata);
                } else {
                    record.naming = fallbackNaming(repository, cli.prNumber, groups);
                }
                await atomicJsonWrite(stateFile, record);
            }
            const ref = reviewReference(repository, cli.prNumber);
            const title =
                cli.modality === "review"
                    ? `Review - ${record.naming.baseTitle}`
                    : record.naming.baseTitle;
            association = await registerSession({
                profile,
                modality: cli.modality,
                worktree,
                title,
                group: record.naming.group,
                reviewRef: ref,
                stateFile,
                record,
                stateRoot: root,
                existingSessions: sessions,
                env,
                runner,
            });
            created = true;
            sessions = await listSessions(profile, env, runner);
        } else {
            await atomicJsonWrite(stateFile, record);
        }

        const session = await reviveSession(
            sessionForAssociation(sessions, association),
            profile,
            env,
            runner,
        );
        if (cli.modality === "normal") {
            return {
                id: association.id,
                created,
                action: "queued",
                title: session.title,
                group: session.group ?? "",
            };
        }

        association.reviewRef ??= reviewReference(repository, cli.prNumber);
        const action = await manageReview({
            created,
            profile,
            association,
            stateFile,
            record,
            stateRoot: root,
            baseRefName: metadata?.baseRefName,
            env,
            runner,
        });
        return {
            id: association.id,
            created,
            action,
            title: session.title,
            group: session.group ?? "",
        };
    } finally {
        await release();
    }
}

export async function cliMain(args = process.argv.slice(2)): Promise<number> {
    if (args.includes("--help") || args.includes("-h")) {
        console.log(usage());
        return 0;
    }
    try {
        const result = await runIntegration(parseCliArgs(args));
        console.log(`${result.id}\t${result.action}\t${result.group}/${result.title}`);
        return 0;
    } catch (error) {
        console.error(`ghd-aoe: ${(error as Error).message}`);
        return 1;
    }
}
