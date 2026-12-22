import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
    chmodSync,
    mkdirSync,
    mkdtempSync,
    realpathSync,
    rmSync,
    symlinkSync,
    writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const channel = Bun.TOML.parse(
    await Bun.file(
        path.resolve(import.meta.dir, "../dot_config/television/cable/rg-edit.toml"),
    ).text(),
) as {
    metadata: { requirements: string[] };
    actions: { open: { command: string; mode: string } };
};

const realGit = Bun.which("git");
if (!realGit) throw new Error("git not found");

// Same substitution tv does for `{split:\::N}` on an rg line.
function render(line: string) {
    const parts = line.split(":");
    return channel.actions.open.command.replace(
        /\{split:\\::(\d+)\}/g,
        (_, n) => parts[Number(n)] ?? "",
    );
}

const argvStub = (name: string) => `#!/bin/sh
echo ${name}
for a in "$@"; do printf '%s\\n' "$a"; done
`;

let base: string;
let withWebstorm: string;
let withoutWebstorm: string;

function stubDir(name: string, tools: string[]) {
    const dir = path.join(base, name);
    mkdirSync(dir);
    for (const tool of tools) {
        const file = path.join(dir, tool);
        writeFileSync(file, argvStub(tool));
        chmodSync(file, 0o755);
    }
    symlinkSync(realGit!, path.join(dir, "git"));
    return dir;
}

beforeAll(() => {
    base = realpathSync(mkdtempSync(path.join(tmpdir(), "rg-edit-test-")));
    withWebstorm = stubDir("with-webstorm", ["webstorm", "vim"]);
    withoutWebstorm = stubDir("without-webstorm", ["vim"]);
});

afterAll(() => {
    rmSync(base, { recursive: true, force: true });
});

function newDir(...segments: string[]) {
    const dir = path.join(base, `case-${Math.random().toString(36).slice(2)}`, ...segments);
    mkdirSync(dir, { recursive: true });
    return dir;
}

function gitInit(dir: string) {
    const result = Bun.spawnSync([realGit!, "init", "-q"], {
        cwd: dir,
        env: { PATH: "/usr/bin:/bin" },
    });
    expect(result.exitCode).toBe(0);
}

const shells: [string, string[]][] = [
    ["zsh -c", ["/bin/zsh", "-f", "-c"]],
    ["sh -c", ["/bin/sh", "-c"]],
];

type OpenOptions = {
    cwd: string;
    line: string;
    stubs: string;
    ssh: string | undefined;
    pwd?: string;
};

function spawnOpen(shell: string[], { cwd, line, stubs, ssh, pwd }: OpenOptions) {
    const env: Record<string, string> = {
        PATH: `${stubs}:/usr/bin:/bin`,
        HOME: base,
        GIT_CONFIG_GLOBAL: "/dev/null",
        GIT_CONFIG_NOSYSTEM: "1",
        GIT_CEILING_DIRECTORIES: base,
    };
    if (ssh !== undefined) env.SSH_CONNECTION = ssh;
    if (pwd !== undefined) env.PWD = pwd;
    return Bun.spawnSync([...shell, render(line)], {
        cwd,
        env,
        stdin: "ignore",
        stdout: "pipe",
        stderr: "pipe",
    });
}

function open(shell: string[], options: OpenOptions) {
    const result = spawnOpen(shell, options);
    expect(result.stderr.toString()).toBe("");
    expect(result.exitCode).toBe(0);
    const [tool, ...argv] = result.stdout.toString().split("\n").slice(0, -1);
    return { tool, argv };
}

test("requirements and mode are unchanged", () => {
    expect(channel.metadata.requirements).toEqual(["rg", "bat"]);
    expect(channel.actions.open.mode).toBe("execute");
});

describe.each(shells)("%s", (_name, shell) => {
    test("webstorm opens the worktree root, then --line N and the absolute file", () => {
        const root = newDir("repo");
        gitInit(root);
        mkdirSync(path.join(root, "src"));
        const result = open(shell, {
            cwd: root,
            line: "src/main.rs:42:let x = 5",
            stubs: withWebstorm,
            ssh: undefined,
        });
        expect(result).toEqual({
            tool: "webstorm",
            argv: [root, "--line", "42", path.join(root, "src/main.rs")],
        });
    });

    test("an empty SSH_CONNECTION still means webstorm", () => {
        const root = newDir("repo");
        gitInit(root);
        const result = open(shell, { cwd: root, line: "a.ts:1:x", stubs: withWebstorm, ssh: "" });
        expect(result.tool).toBe("webstorm");
    });

    test("webstorm outside a git repository gets no project argument", () => {
        const dir = newDir("plain");
        const result = open(shell, {
            cwd: dir,
            line: "notes.txt:7:todo",
            stubs: withWebstorm,
            ssh: undefined,
        });
        expect(result).toEqual({
            tool: "webstorm",
            argv: ["--line", "7", path.join(dir, "notes.txt")],
        });
    });

    test("a path with spaces stays one argument", () => {
        const root = newDir("my repo");
        gitInit(root);
        mkdirSync(path.join(root, "my dir"));
        const result = open(shell, {
            cwd: root,
            line: "my dir/a file.ts:3:x",
            stubs: withWebstorm,
            ssh: undefined,
        });
        expect(result).toEqual({
            tool: "webstorm",
            argv: [root, "--line", "3", path.join(root, "my dir/a file.ts")],
        });
    });

    test("an absolute path is not prefixed with the cwd", () => {
        const root = newDir("repo");
        gitInit(root);
        const file = path.join(root, "abs.ts");
        const result = open(shell, {
            cwd: newDir("elsewhere"),
            line: `${file}:5:x`,
            stubs: withWebstorm,
            ssh: undefined,
        });
        expect(result).toEqual({ tool: "webstorm", argv: [root, "--line", "5", file] });
    });

    test("in a symlinked directory the file stays under the project argument", () => {
        const root = newDir("repo");
        gitInit(root);
        mkdirSync(path.join(root, "src"));
        const link = path.join(newDir("links"), "repo");
        symlinkSync(root, link);
        const { tool, argv } = open(shell, {
            cwd: link,
            pwd: link,
            line: "src/main.rs:42:let x = 5",
            stubs: withWebstorm,
            ssh: undefined,
        });
        expect(tool).toBe("webstorm");
        expect(argv).toEqual([argv[0], "--line", "42", path.join(argv[0], "src/main.rs")]);
    });

    test("falls back to vim when webstorm is not on PATH", () => {
        const dir = newDir("plain");
        const result = open(shell, {
            cwd: dir,
            line: "src/main.rs:42:let x = 5",
            stubs: withoutWebstorm,
            ssh: undefined,
        });
        expect(result).toEqual({ tool: "vim", argv: ["+42", path.join(dir, "src/main.rs")] });
    });

    test("falls back to vim over SSH even with webstorm on PATH", () => {
        const dir = newDir("plain");
        const result = open(shell, {
            cwd: dir,
            line: "src/main.rs:42:let x = 5",
            stubs: withWebstorm,
            ssh: "10.0.0.1 51234 10.0.0.2 22",
        });
        expect(result).toEqual({ tool: "vim", argv: ["+42", path.join(dir, "src/main.rs")] });
    });

    // vim runs `+<text>` as an Ex command, so `+!cmd` from a file name would execute cmd.
    test.each(["notes:!touch X", "a:12|!touch X"])(
        "the vim fallback gets no + argument but a line number for the file %s",
        (file) => {
            const result = spawnOpen(shell, {
                cwd: newDir("plain"),
                line: `${file}:1:hello`,
                stubs: withoutWebstorm,
                ssh: undefined,
            });
            const plusArgs = result.stdout
                .toString()
                .split("\n")
                .filter((arg) => arg.startsWith("+"));
            expect(plusArgs.filter((arg) => !/^\+\d+$/.test(arg))).toEqual([]);
        },
    );
});
