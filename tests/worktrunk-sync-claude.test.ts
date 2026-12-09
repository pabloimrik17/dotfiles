import { afterEach, expect, setDefaultTimeout, test } from "bun:test";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

const config = Bun.TOML.parse(
    await Bun.file(path.join(import.meta.dir, "../dot_config/worktrunk/config.toml")).text(),
) as { "pre-remove": Record<string, string> };
const hook = config["pre-remove"]["sync-claude"];
const roots: string[] = [];

// The held-lock case waits out the hook's whole retry budget.
setDefaultTimeout(30_000);

afterEach(async () => {
    await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

type Settings = { permissions?: { allow?: string[]; deny?: string[] }; [key: string]: unknown };

async function setup() {
    const root = await mkdtemp(path.join(tmpdir(), "worktrunk sync "));
    roots.push(root);
    const base = path.join(root, "base");
    await mkdir(base);
    const baseSettings = path.join(base, ".claude/settings.local.json");
    async function worktree(
        name: string,
        settings?: Settings | string,
        basePath: string | null = base,
    ) {
        const dir = path.join(root, name);
        await mkdir(path.join(dir, ".claude"), { recursive: true });
        if (basePath !== null)
            await writeFile(path.join(dir, ".claude/.worktree-base"), `${basePath}\n`);
        if (settings !== undefined) {
            await writeFile(
                path.join(dir, ".claude/settings.local.json"),
                typeof settings === "string" ? settings : JSON.stringify(settings),
            );
        }
        return dir;
    }
    async function writeBase(settings: Settings) {
        await mkdir(path.dirname(baseSettings), { recursive: true });
        await writeFile(baseSettings, JSON.stringify(settings));
    }
    async function run(cwd: string) {
        const child = Bun.spawn(["/bin/sh", "-c", hook], { cwd, stdout: "pipe", stderr: "pipe" });
        const [exitCode, stderr] = await Promise.all([
            child.exited,
            new Response(child.stderr).text(),
        ]);
        return { exitCode, stderr };
    }
    const readBase = async () => (await Bun.file(baseSettings).json()) as Settings;
    const baseClaudeFiles = async () => (await readdir(path.join(base, ".claude"))).sort();
    return { base, baseSettings, worktree, writeBase, run, readBase, baseClaudeFiles };
}

test("merges into the base: permission arrays unioned, worktree wins elsewhere", async () => {
    const t = await setup();
    await t.writeBase({
        model: "base",
        keep: true,
        permissions: { allow: ["a", "b"], deny: ["x"] },
    });
    const wt = await t.worktree("wt", { model: "wt", permissions: { allow: ["b", "c"] } });

    expect(await t.run(wt)).toEqual({ exitCode: 0, stderr: "" });
    expect(await t.readBase()).toEqual({
        model: "wt",
        keep: true,
        permissions: { allow: ["a", "b", "c"], deny: ["x"] },
    });
    expect(await t.baseClaudeFiles()).toEqual(["settings.local.json"]);
});

test("copies the file when the base has none, creating .claude", async () => {
    const t = await setup();
    const wt = await t.worktree("wt", { permissions: { allow: ["a"] } });

    expect(await t.run(wt)).toEqual({ exitCode: 0, stderr: "" });
    expect(await t.readBase()).toEqual({ permissions: { allow: ["a"] } });
    expect(await t.baseClaudeFiles()).toEqual(["settings.local.json"]);
});

test.each([
    ["no .worktree-base", { permissions: { allow: ["a"] } }, null],
    ["no settings file", undefined, undefined],
    ["a base worktree that is gone", { permissions: { allow: ["a"] } }, "/nonexistent/base"],
] as const)("skips silently with %s", async (_name, settings, basePath) => {
    const t = await setup();
    const wt = await t.worktree("wt", settings, basePath === undefined ? t.base : basePath);

    expect(await t.run(wt)).toEqual({ exitCode: 0, stderr: "" });
    expect(existsSync(path.join(t.base, ".claude"))).toBe(false);
});

test("a failed merge warns, exits 0 and leaves the base as it was", async () => {
    const t = await setup();
    await t.writeBase({ permissions: { allow: ["a"] } });
    const wt = await t.worktree("wt", "{ not json");

    const result = await t.run(wt);

    expect(result.exitCode).toBe(0);
    expect(result.stderr).toContain("warn: claude settings merge failed");
    expect(await t.readBase()).toEqual({ permissions: { allow: ["a"] } });
    expect(await t.baseClaudeFiles()).toEqual(["settings.local.json"]);
});

// wt step prune runs pre-remove hooks concurrently (worktrunk 0.81).
test.each([
    ["an existing base file", true],
    ["no base file", false],
])("concurrent removals with %s keep every entry", async (_name, withBase) => {
    const t = await setup();
    if (withBase) await t.writeBase({ permissions: { allow: ["base"] } });
    const names = Array.from({ length: 8 }, (_, index) => `wt-${index}`);
    const worktrees = await Promise.all(
        names.map((name) => t.worktree(name, { permissions: { allow: [name] } })),
    );

    const results = await Promise.all(worktrees.map((wt) => t.run(wt)));

    expect(results).toEqual(names.map(() => ({ exitCode: 0, stderr: "" })));
    expect((await t.readBase()).permissions?.allow).toEqual(
        [...(withBase ? ["base"] : []), ...names].sort(),
    );
    expect(await t.baseClaudeFiles()).toEqual(["settings.local.json"]);
});

test("a lock held past the wait warns, exits 0 and leaves the base as it was", async () => {
    const t = await setup();
    await t.writeBase({ permissions: { allow: ["a"] } });
    const lock = path.join(t.base, ".claude/.sync-claude.lock");
    await writeFile(lock, "");
    const wt = await t.worktree("wt", { permissions: { allow: ["b"] } });

    const result = await t.run(wt);

    expect(result.exitCode).toBe(0);
    expect(result.stderr).toContain(`${lock} is held`);
    expect(await t.readBase()).toEqual({ permissions: { allow: ["a"] } });
    expect(await t.baseClaudeFiles()).toEqual([".sync-claude.lock", "settings.local.json"]);
});
