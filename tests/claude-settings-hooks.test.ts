import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { renderTemplate } from "./support/render-template";

const repositoryRoot = path.resolve(import.meta.dir, "..");
const settings = path.join(repositoryRoot, "dot_claude", "modify_settings.json.tmpl");

type Hook = { type: string; command: string; timeout?: number };
type Group = { matcher?: string; hooks: Hook[] };
type Hooks = Record<string, Group[]>;

const aoe: Record<string, Hooks> = {
    "1.14": await Bun.file(path.join(import.meta.dir, "fixtures", "aoe-hooks-1.14.json")).json(),
    "1.26": await Bun.file(path.join(import.meta.dir, "fixtures", "aoe-hooks-1.26.json")).json(),
};
const versions = Object.keys(aoe);

// Keys out of alphabetical order: the merge must keep each writer's key order.
const rexGroup: Group = {
    hooks: [
        {
            type: "command",
            command:
                "/bin/sh -c 'rex __internal session-start --agent claude --feature-session-naming=false 2>/dev/null || true'",
            timeout: 5,
        },
    ],
};
const unknownAoeGroup: Group = {
    hooks: [{ type: "command", command: "sh -c 'printf whatever; exit 0 # aoe-hooks'" }],
};
const bdPrimeGroup: Group = { hooks: [{ type: "command", command: "bd prime" }] };

let directory: string;
let script: string;
let managedText: string;

function merge(live: string) {
    const result = Bun.spawnSync(["/bin/sh", script], {
        cwd: repositoryRoot,
        stdin: Buffer.from(live),
        stdout: "pipe",
        stderr: "pipe",
    });
    expect(result.exitCode, result.stderr.toString()).toBe(0);
    return result.stdout.toString();
}

// A live file that already holds every managed key, so only `hooks` can differ.
function convergedWith(hooks: Hooks) {
    return JSON.stringify({ ...JSON.parse(managedText), hooks }, null, 2) + "\n";
}

function isAoeCommand(command: string) {
    return command.replace(/['"\s]+$/, "").endsWith("0 # aoe-hooks");
}

beforeAll(async () => {
    const rendered = renderTemplate(settings, {
        machineType: "personal",
        chezmoi: { os: "darwin", arch: "arm64", homeDir: "/home/test", destDir: "/home/test" },
    });
    directory = await mkdtemp(path.join(tmpdir(), "claude-hooks-"));
    script = path.join(directory, "modify_settings.sh");
    await writeFile(script, rendered, { mode: 0o755 });
    managedText = merge("{}");
});

afterAll(async () => {
    await rm(directory, { recursive: true, force: true });
});

describe("AoE owns its Claude Code hooks", () => {
    test.each([
        ["no live file", ""],
        ["an empty live file", "{}"],
    ])("managed settings from %s carry no AoE hook", (_, live) => {
        const out = merge(live);
        expect(out).not.toContain("aoe-hooks");
        expect(JSON.parse(out)).not.toHaveProperty("hooks");
    });

    test.each(versions)("fixture %s holds only AoE groups, SessionStart among them", (version) => {
        expect(aoe[version].SessionStart?.length).toBeGreaterThan(0);
        const groups = Object.values(aoe[version]).flat();
        for (const group of groups) {
            expect(group.hooks.length).toBeGreaterThan(0);
            for (const hook of group.hooks) expect(isAoeCommand(hook.command)).toBe(true);
        }
    });

    test.each(versions)("AoE %s groups survive an apply byte-identical", (version) => {
        const live = convergedWith(aoe[version]);
        expect(merge(live)).toBe(live);
    });

    // AoE 1.26 writes settings.json without a final newline.
    test("a converged file without a final newline is kept byte-identical", () => {
        const live = convergedWith(aoe["1.26"]).replace(/\n$/, "");
        expect(merge(live)).toBe(live);
    });
});

describe("Live hook groups pass through the merge", () => {
    test.each([
        ["Rex, then AoE", () => [rexGroup, aoe["1.26"].SessionStart[0]]],
        ["AoE, then Rex", () => [aoe["1.26"].SessionStart[0], rexGroup]],
        [
            "AoE 1.14, AoE 1.26, unknown AoE",
            () => [aoe["1.14"].SessionStart[0], aoe["1.26"].SessionStart[0], unknownAoeGroup],
        ],
    ])("SessionStart with %s is unchanged and in order", (_, groups) => {
        const live = convergedWith({ SessionStart: groups() });
        expect(merge(live)).toBe(live);
    });

    test("hooks survive unchanged while managed keys are added", () => {
        const hooks: Hooks = {
            ...aoe["1.26"],
            SessionStart: [aoe["1.26"].SessionStart[0], rexGroup],
        };
        const out = JSON.parse(merge(JSON.stringify({ hooks, theme: "dark" })));
        expect(out.advisorModel).toBeDefined();
        expect(JSON.stringify(out.hooks)).toBe(JSON.stringify(hooks));
    });

    test("hooks.PreCompact is deleted, the other events kept", () => {
        const live = convergedWith({ PreCompact: [bdPrimeGroup], SessionStart: [rexGroup] });
        expect(merge(live)).toBe(convergedWith({ SessionStart: [rexGroup] }));
    });

    test.each([
        ["no live file", () => ""],
        ["an empty live file", () => "{}"],
        [
            "Rex and AoE 1.26 groups, no managed keys",
            () =>
                JSON.stringify({
                    hooks: {
                        ...aoe["1.26"],
                        SessionStart: [rexGroup, ...aoe["1.26"].SessionStart],
                    },
                }),
        ],
    ])("%s: output fed back in is byte-identical", (_, live) => {
        const first = merge(live());
        expect(merge(first)).toBe(first);
    });
});
