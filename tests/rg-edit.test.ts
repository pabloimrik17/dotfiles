import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
    chmodSync,
    existsSync,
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
    source: { command: string };
    preview: { command: string };
    actions: { open: { command: string; mode: string } };
};

const realGit = Bun.which("git");
if (!realGit) throw new Error("git not found");

const realRg = Bun.which("rg");
if (!realRg) throw new Error("rg not found");

// Imitates tv 0.15.9 (string_pipeline 0.13.0) for `{split:\::N}` and `{split:\::N|replace:s/P/R/g}`:
// no shell escaping, an index past the end gives the last field, and R is used raw, so `\'` keeps its backslash.
function render(template: string, line: string) {
    const parts = line.split(":");
    const sed = String.raw`(?:\\.|[^/\\])*`;
    const placeholder = new RegExp(
        String.raw`\{split:\\::(\d+)(?:\|replace:s/(${sed})/(${sed})/g)?\}`,
        "g",
    );
    const unknown = template.replace(placeholder, "").match(/\{split:.*?\}/);
    if (unknown) throw new Error(`render() does not support ${unknown[0]}`);
    return template.replace(placeholder, (_, n, pattern?: string, replacement = "") => {
        const field = parts[Math.min(Number(n), parts.length - 1)];
        if (pattern === undefined) return field;
        if (replacement.includes("$")) throw new Error("render() does not expand $ in replace");
        return field.replace(new RegExp(pattern, "gu"), () => replacement);
    });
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
    withoutWebstorm = stubDir("without-webstorm", ["vim", "bat"]);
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
    template?: string;
    gitEnv?: Record<string, string>;
};

function spawnOpen(
    shell: string[],
    { cwd, line, stubs, ssh, pwd, template = channel.actions.open.command, gitEnv }: OpenOptions,
) {
    const env: Record<string, string> = {
        PATH: `${stubs}:/usr/bin:/bin`,
        HOME: base,
        GIT_CONFIG_GLOBAL: "/dev/null",
        GIT_CONFIG_NOSYSTEM: "1",
        GIT_CEILING_DIRECTORIES: base,
        ...gitEnv,
    };
    if (ssh !== undefined) env.SSH_CONNECTION = ssh;
    if (pwd !== undefined) env.PWD = pwd;
    return Bun.spawnSync([...shell, render(template, line)], {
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

    test.each(["GIT_DIR", "GIT_WORK_TREE", "GIT_DIR GIT_WORK_TREE"])(
        "an inherited %s does not choose the project",
        (names) => {
            const other = newDir("other");
            gitInit(other);
            const inherited: Record<string, string> = {
                GIT_DIR: path.join(other, ".git"),
                GIT_WORK_TREE: other,
            };
            const gitEnv = Object.fromEntries(names.split(" ").map((n) => [n, inherited[n]!]));
            const root = newDir("repo");
            gitInit(root);
            mkdirSync(path.join(root, "src"));
            const dir = newDir("plain");
            const options = { stubs: withWebstorm, ssh: undefined, gitEnv };

            const inRepo = open(shell, { ...options, cwd: root, line: "src/main.rs:42:x" });
            const outside = open(shell, { ...options, cwd: dir, line: "notes.txt:7:todo" });

            expect([inRepo.argv, outside.argv]).toEqual([
                [root, "--line", "42", path.join(root, "src/main.rs")],
                ["--line", "7", path.join(dir, "notes.txt")],
            ]);
        },
    );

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
        "the vim fallback rejects the file %s instead of opening it",
        (file) => {
            const result = spawnOpen(shell, {
                cwd: newDir("plain"),
                line: `${file}:1:hello`,
                stubs: withoutWebstorm,
                ssh: undefined,
            });
            expect(result.exitCode).not.toBe(0);
            expect(result.stderr.toString()).toContain("no line number");
            expect(result.stdout.toString()).toBe("");
        },
    );

    test("each entry the source lists opens its own file or is rejected", () => {
        const cwd = newDir("plain");
        const contents: Record<string, string> = {
            a: "in a\n".repeat(8),
            "a:7:b.ts": "in colon file\n",
            "log-10:30:00.txt": "in stamped file\n",
        };
        for (const [file, text] of Object.entries(contents)) {
            writeFileSync(path.join(cwd, file), text);
        }
        const source = Bun.spawnSync([...shell, channel.source.command], {
            cwd,
            env: { PATH: `${path.dirname(realRg!)}:/usr/bin:/bin`, HOME: base },
            stdin: "ignore",
        });
        const entries = source.stdout.toString().split("\n").slice(0, -1);
        expect(entries.filter((entry) => entry.endsWith(":in a"))).toHaveLength(8);

        const wrong: string[] = [];
        for (const entry of entries) {
            const result = spawnOpen(shell, {
                cwd,
                line: entry,
                stubs: withoutWebstorm,
                ssh: undefined,
            });
            const opened = result.stdout.toString();
            if (result.exitCode !== 0 && opened === "") continue;
            const [, at, file] = opened.split("\n");
            const text = entry.slice(entry.lastIndexOf(":") + 1);
            const origin = Object.keys(contents).find((name) => contents[name].includes(text))!;
            if (file !== path.join(cwd, origin)) {
                wrong.push(`${entry} -> ${at} ${path.basename(file)}`);
            }
        }
        expect(wrong).toEqual([]);
    });

    test.each([
        ["only a file with a colon in its name", ["a:b.ts"]],
        ["no files", []],
    ])("tv lists no match in a directory with %s", (_case, files) => {
        const cwd = newDir("plain");
        for (const file of files) writeFileSync(path.join(cwd, file), "hello\n");
        const source = Bun.spawnSync([...shell, channel.source.command], {
            cwd,
            env: { PATH: `${path.dirname(realRg!)}:/usr/bin:/bin`, HOME: base },
            stdin: "ignore",
        });
        const stdout = source.stdout.toString();
        // tv 0.15.9 drops blank lines, but with no stdout at all it lists its own notice and stderr.
        expect(stdout).not.toBe("");
        expect(stdout.trim()).toBe("");
    });

    const quotedNames = ["it's.md", "x';touch PWNED;'.md", "x';touch PWNED;#.md"];

    test.each(quotedNames)("the action passes the file name %s as data", (file) => {
        const cwd = newDir("plain");
        const result = spawnOpen(shell, {
            cwd,
            line: `${file}:3:hello`,
            stubs: withoutWebstorm,
            ssh: undefined,
        });
        expect(existsSync(path.join(cwd, "PWNED"))).toBe(false);
        expect(result.stdout.toString()).toBe(`vim\n+3\n${path.join(cwd, file)}\n`);
    });

    test.each(quotedNames)("the preview passes the file name %s as data", (file) => {
        const cwd = newDir("plain");
        const result = spawnOpen(shell, {
            cwd,
            line: `${file}:3:hello`,
            stubs: withoutWebstorm,
            ssh: undefined,
            template: channel.preview.command,
        });
        expect(existsSync(path.join(cwd, "PWNED"))).toBe(false);
        expect(result.stdout.toString()).toBe(
            `bat\n-n\n--color=always\n--highlight-line\n3\n--\n${file}\n`,
        );
    });

    test.each(["-x.ts", "--version", "-notes.md", "--pager=touch PWNED"])(
        "the preview passes the file name %s as data, not as an option",
        (file) => {
            const result = spawnOpen(shell, {
                cwd: newDir("plain"),
                line: `${file}:3:hello`,
                stubs: withoutWebstorm,
                ssh: undefined,
                template: channel.preview.command,
            });
            expect(result.stdout.toString()).toBe(
                `bat\n-n\n--color=always\n--highlight-line\n3\n--\n${file}\n`,
            );
        },
    );

    test.each([
        ["action", channel.actions.open.command],
        ["preview", channel.preview.command],
    ])(
        "the %s runs no code from the second field of a file name with a colon",
        (_part, template) => {
            const cwd = newDir("plain");
            spawnOpen(shell, {
                cwd,
                line: "a:';touch PWNED;':1:x:1:hello",
                stubs: withoutWebstorm,
                ssh: undefined,
                template,
            });
            expect(existsSync(path.join(cwd, "PWNED"))).toBe(false);
        },
    );
});
