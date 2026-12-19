import { afterEach, describe, expect, test } from "bun:test";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { renderTemplate } from "./support/render-template";

const repositoryRoot = path.resolve(import.meta.dir, "..");
const settings = path.join(repositoryRoot, "dot_claude", "modify_settings.json.tmpl");
const temporaryDirectories: string[] = [];

const GRANOLA_ASK = [
    "mcp__granola__create_meeting_note_from_transcript",
    "mcp__granola__share_meeting",
    "mcp__granola__confirm_share_meeting",
    "mcp__granola__give_feedback",
    "mcp__granola__switch_workspace",
    "mcp__granola__sign_out",
];

afterEach(async () => {
    await Promise.all(
        temporaryDirectories.splice(0).map((root) => rm(root, { recursive: true, force: true })),
    );
});

type MachineType = "personal" | "work" | undefined;
type Permissions = { allow: string[]; ask: string[]; deny: string[] };

function render(machineType: MachineType) {
    const data: Record<string, unknown> = {
        chezmoi: { os: "darwin", arch: "arm64", homeDir: "/home/test", destDir: "/home/test" },
    };
    if (machineType !== undefined) data.machineType = machineType;
    return renderTemplate(settings, data);
}

function managedPermissions(rendered: string): Permissions {
    const json = rendered.match(/MANAGED = json\.loads\(r'''\n([\s\S]*?)\n'''/)?.[1];
    expect(json).toBeDefined();
    return JSON.parse(json!).permissions;
}

async function merge(rendered: string) {
    const directory = await mkdtemp(path.join(tmpdir(), "granola-permissions-"));
    temporaryDirectories.push(directory);
    const script = path.join(directory, "modify_settings.sh");
    await writeFile(script, rendered, { mode: 0o755 });
    const result = Bun.spawnSync(["/bin/sh", script], {
        cwd: repositoryRoot,
        stdin: Buffer.from("{}"),
        stdout: "pipe",
        stderr: "pipe",
    });
    expect(result.exitCode, result.stderr.toString()).toBe(0);
    return JSON.parse(result.stdout.toString());
}

function granolaRules(permissions: Permissions) {
    return [...permissions.allow, ...permissions.ask, ...permissions.deny].filter((entry) =>
        entry.includes("mcp__granola__"),
    );
}

describe("Granola MCP permissions", () => {
    test("work asks before each Granola write tool", async () => {
        const rendered = render("work");
        const permissions = managedPermissions(rendered);
        expect(permissions.ask.filter((entry) => entry.includes("mcp__granola__"))).toEqual(
            GRANOLA_ASK,
        );
        expect(permissions.allow.filter((entry) => entry.includes("mcp__granola__"))).toEqual([]);
        expect(permissions.deny.filter((entry) => entry.includes("mcp__granola__"))).toEqual([]);
        expect((await merge(rendered)).permissions.ask).toEqual(
            expect.arrayContaining(GRANOLA_ASK),
        );
    });

    test.each<MachineType>(["personal", undefined])("%p has no Granola rule", async (type) => {
        const rendered = render(type);
        expect(granolaRules(managedPermissions(rendered))).toEqual([]);
        expect(JSON.stringify((await merge(rendered)).permissions)).not.toContain("mcp__granola__");
    });
});
