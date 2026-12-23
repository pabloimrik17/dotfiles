#!/usr/bin/env bun

import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

interface FixtureSession {
    id: string;
    title: string;
    path: string;
    group: string;
    profile: string;
    tool?: string;
    cmdOverride?: string;
    extraArgs?: string;
    agent_session_id?: string | null;
    state?: string;
    omitState?: boolean;
    archivedBeforeTrash?: boolean;
    // The state daemon reads still report after a restore or unarchive.
    staleState?: string;
}

interface Fixture {
    profile?: string;
    worktree: string;
    plugins?: Array<{ id: string; scope: string; enabled: boolean; projectPath?: string }>;
    metadata?: {
        title: string;
        body: string;
        headRefName: string;
        baseRefName?: string;
        url?: string;
    };
    groups?: Array<{ name: string; path: string; session_count?: number; children?: unknown[] }>;
    sessions?: FixtureSession[];
    runtime?: Array<{ session: string; state: string }>;
    starts?: number;
    legacyLaunches?: number;
    lastLaunchArgs?: string[];
    lastCommandOverride?: string;
    inference?: {
        output?: string;
        stderr?: string;
        exitCode?: number;
        delayMs?: number;
    };
    lifecycle?: {
        noTransition?: "restore" | "unarchive";
        refresh?: "fail" | "missing" | "omit-state";
        refreshPending?: boolean;
        // aoe 1.26: restore and unarchive write storage directly, and this many
        // daemon reads (`list` and `session show`) still report the old state.
        staleReads?: number;
        staleRemaining?: number;
    };
    failures?: {
        wt?: boolean;
        gh?: boolean;
        add?: boolean;
        addAfterCreate?: boolean;
        start?: boolean;
        restore?: boolean;
        unarchive?: boolean;
    };
}

const command = process.argv[2];
const args = process.argv.slice(3);
const fixturePath = process.env.GHD_AOE_FIXTURE;
if (!fixturePath) throw new Error("GHD_AOE_FIXTURE is required");

// aoe splits --extra-args like a shell.
const splitShellWords = (input: string): string[] =>
    (input.match(/(?:[^\s'"]|'[^']*'|"[^"]*")+/g) ?? []).map((word) =>
        word.replace(/'([^']*)'|"([^"]*)"/g, (_, single, double) => single ?? double),
    );

// aoe 1.26 records a conversation only when the command's program is `claude` itself
// and the launch has at most one positional argument.
const recordsConversation = (session: FixtureSession): boolean => {
    const program = splitShellWords(session.cmdOverride ?? "claude").find(
        (word) => !/^[A-Za-z_]\w*=/.test(word),
    );
    const positionals = splitShellWords(session.extraArgs ?? "").filter(
        (word) => !word.startsWith("-"),
    );
    return program === "claude" && positionals.length <= 1;
};

const writeTranscript = (conversation: string): void => {
    const project = path.join(process.env.CLAUDE_CONFIG_DIR!, "projects", "fixture");
    mkdirSync(project, { recursive: true });
    writeFileSync(path.join(project, conversation + ".jsonl"), "{}\n");
};

const readFixture = async (): Promise<Fixture> =>
    JSON.parse(await Bun.file(fixturePath).text()) as Fixture;
const writeFixture = async (fixture: Fixture): Promise<void> => {
    await Bun.write(fixturePath, JSON.stringify(fixture, null, 2) + "\n");
};
appendFileSync(
    process.env.GHD_AOE_FIXTURE_LOG || fixturePath + ".jsonl",
    JSON.stringify({
        command,
        args,
        cwd: process.cwd(),
        thinking: process.env.MAX_THINKING_TOKENS,
    }) + "\n",
);

if (command === "wt") {
    const fixture = await readFixture();
    if (fixture.failures?.wt) {
        console.error("fixture Worktrunk failure");
        process.exit(31);
    }
    console.log(fixture.worktree);
    process.exit(0);
}

if (command === "gh") {
    const fixture = await readFixture();
    if (fixture.failures?.gh || !fixture.metadata) {
        console.error("fixture GitHub failure");
        process.exit(32);
    }
    console.log(JSON.stringify(fixture.metadata));
    process.exit(0);
}

if (command === "claude") {
    const fixture = await readFixture();
    if (args[0] === "plugin") {
        if (args.join(" ") !== "plugin list --json") {
            console.error("Unsupported claude fixture invocation: " + args.join(" "));
            process.exit(41);
        }
        console.log(
            JSON.stringify(
                fixture.plugins ?? [
                    { id: "autonomous@daily-agentic-task-force", scope: "user", enabled: true },
                ],
            ),
        );
        process.exit(0);
    }
    const inference = fixture.inference ?? {};
    if (inference.delayMs) {
        await Bun.sleep(inference.delayMs);
    }
    if (inference.output) console.log(inference.output);
    if (inference.stderr) console.error(inference.stderr);
    process.exit(inference.exitCode ?? 0);
}

if (command !== "aoe") throw new Error("Unknown fixture command: " + command);

const fixture = await readFixture();
fixture.sessions ??= [];
fixture.runtime ??= [];
const requireSession = (id: string): FixtureSession => {
    const session = fixture.sessions?.find(
        (candidate) => candidate.id === id && candidate.profile === profile,
    );
    if (!session) {
        console.error("fixture session missing");
        process.exit(35);
    }
    return session;
};
// What a daemon read reports: the state just left while reads are still stale.
const daemonState = (session: FixtureSession, stale: boolean): string | undefined =>
    (stale && session.staleState) || session.state;
const staleRead = (): boolean => {
    const lifecycle = fixture.lifecycle ?? {};
    if (!lifecycle.staleRemaining) return false;
    lifecycle.staleRemaining -= 1;
    return true;
};
const profileIndex = args.indexOf("--profile");
const profile =
    profileIndex >= 0
        ? args[profileIndex + 1]!
        : process.env.AGENT_OF_EMPIRES_PROFILE || fixture.profile || "main";
const commandArgs =
    profileIndex >= 0
        ? [...args.slice(0, profileIndex), ...args.slice(profileIndex + 2)]
        : [...args];

if (commandArgs[0] === "profile" && commandArgs[1] === "default") {
    console.log("Default profile: " + (fixture.profile || "main"));
    process.exit(0);
}

if (commandArgs[0] === "list") {
    const stale = staleRead();
    const sessions = fixture.sessions
        .filter((session) => session.profile === profile)
        .map((session) => {
            const { staleState: _staleState, ...row } = session;
            return {
                ...row,
                state: session.omitState ? undefined : (daemonState(session, stale) ?? "live"),
            };
        });
    if (stale) await writeFixture(fixture);
    console.log(JSON.stringify(sessions));
    process.exit(0);
}

if (commandArgs[0] === "group" && commandArgs[1] === "list") {
    console.log(JSON.stringify(fixture.groups ?? []));
    process.exit(0);
}

if (commandArgs[0] === "ps") {
    console.log(JSON.stringify(fixture.runtime));
    process.exit(0);
}

if (commandArgs[0] === "add") {
    if (fixture.failures?.add) {
        console.error("fixture AoE add failure");
        process.exit(33);
    }
    const sessionPath = path.resolve(commandArgs[1]!);
    const titleIndex = commandArgs.indexOf("--title");
    const groupIndex = commandArgs.indexOf("--group");
    const overrideIndex = commandArgs.indexOf("--cmd-override");
    const extraIndex = commandArgs.indexOf("--extra-args");
    const title = commandArgs[titleIndex + 1]!;
    const group = commandArgs[groupIndex + 1]!;
    const existing = fixture.sessions.find(
        (session) =>
            session.profile === profile &&
            session.title === title &&
            path.resolve(session.path) === sessionPath,
    );
    if (existing) {
        console.log("Session already exists: " + existing.id);
        await writeFixture(fixture);
        process.exit(0);
    }
    const session: FixtureSession = {
        id: "session-" + (fixture.sessions.length + 1),
        title,
        path: sessionPath,
        group,
        profile,
        tool: "claude",
        cmdOverride: overrideIndex >= 0 ? commandArgs[overrideIndex + 1] : undefined,
        extraArgs: extraIndex >= 0 ? commandArgs[extraIndex + 1] : undefined,
        agent_session_id: null,
    };
    fixture.sessions.push(session);
    if (commandArgs.includes("-l") || commandArgs.includes("--launch")) {
        fixture.legacyLaunches = (fixture.legacyLaunches ?? 0) + 1;
        session.agent_session_id = "00000000-0000-4000-8000-000000000001";
    }
    await writeFixture(fixture);
    if (fixture.failures?.addAfterCreate) {
        console.error("fixture interrupted after registration");
        process.exit(34);
    }
    console.log("Added session " + session.id);
    process.exit(0);
}

if (commandArgs[0] === "session" && ["restore", "unarchive"].includes(commandArgs[1]!)) {
    const operation = commandArgs[1] as "restore" | "unarchive";
    const session = requireSession(commandArgs[2]!);
    if (fixture.failures?.[operation]) {
        console.error("fixture AoE " + operation + " failure");
        process.exit(39);
    }
    if (fixture.lifecycle?.noTransition !== operation) {
        if (fixture.lifecycle?.staleReads) {
            session.staleState = session.state ?? "live";
            fixture.lifecycle.staleRemaining = fixture.lifecycle.staleReads;
        }
        session.state =
            operation === "restore" && session.archivedBeforeTrash ? "archived" : "live";
    }
    fixture.lifecycle ??= {};
    fixture.lifecycle.refreshPending = true;
    await writeFixture(fixture);
    console.log("Completed " + operation);
    process.exit(0);
}

if (commandArgs[0] === "session" && commandArgs[1] === "show") {
    const id = commandArgs[2]!;
    // The read that verifies a restore or unarchive.
    const refresh = fixture.lifecycle?.refreshPending ? fixture.lifecycle.refresh : undefined;
    if (refresh === "fail") {
        console.error("fixture lifecycle refresh failure");
        process.exit(38);
    }
    if (refresh === "missing") {
        console.error("Error: Session not found: " + id);
        process.exit(1);
    }
    const session = requireSession(id);
    const running = fixture.runtime.some((row) => row.session === id);
    const stale = staleRead();
    if (stale) await writeFixture(fixture);
    const { staleState: _staleState, ...shown } = session;
    console.log(
        JSON.stringify({
            ...shown,
            state: refresh === "omit-state" ? undefined : daemonState(session, stale),
            status: running ? "running" : "stopped",
        }),
    );
    process.exit(0);
}

if (commandArgs[0] === "session" && commandArgs[1] === "start") {
    if (fixture.failures?.start) {
        console.error("fixture AoE start failure");
        process.exit(36);
    }
    const id = commandArgs[2]!;
    const session = requireSession(id);
    if (session.state === "trashed" || session.state === "archived") {
        console.error("fixture cannot start hidden session");
        process.exit(40);
    }
    const recorded = recordsConversation(session);
    if (session.agent_session_id && !recorded) {
        console.error("wrapper execution contract is missing");
        process.exit(42);
    }
    const resume = Boolean(session.agent_session_id);
    const conversation = session.agent_session_id || "00000000-0000-4000-8000-000000000001";
    fixture.lastLaunchArgs = [
        ...splitShellWords(session.extraArgs ?? ""),
        ...(recorded ? [resume ? "--resume" : "--session-id", conversation] : []),
    ];
    fixture.lastCommandOverride = session.cmdOverride;
    fixture.starts = (fixture.starts ?? 0) + 1;
    if (recorded) {
        session.agent_session_id = conversation;
        if (!resume) writeTranscript(conversation);
    }
    if (!fixture.runtime.some((row) => row.session === id)) {
        fixture.runtime.push({ session: id, state: "running" });
    }
    await writeFixture(fixture);
    console.log("Started " + id);
    process.exit(0);
}

console.error("Unsupported aoe fixture invocation: " + commandArgs.join(" "));
process.exit(37);
