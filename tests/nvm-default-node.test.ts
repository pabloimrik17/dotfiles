import { describe, expect, test } from "bun:test";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { renderTemplate } from "./support/render-template";

const repositoryRoot = path.resolve(import.meta.dir, "..");
const partialPath = path.join(repositoryRoot, ".chezmoitemplates", "nvm-default-node");
const zshrcTemplate = path.join(repositoryRoot, "dot_zshrc.tmpl");
const zsh = Bun.which("zsh");
if (!zsh) throw new Error("zsh not found");

const partial = renderTemplate(partialPath, {});

type Fixture = {
    versions?: string[];
    nodeless?: Record<string, "no-bin" | "empty-bin">;
    aliases?: Record<string, string>;
    createVersionsDir?: boolean;
};

type Sandbox = { home: string; nvmDir: string; blockFile: string; cleanup: () => void };

const sandboxes: Sandbox[] = [];

function makeSandbox(fixture: Fixture = {}): Sandbox {
    const home = mkdtempSync(path.join(tmpdir(), "nvm-default-node-"));
    const nvmDir = path.join(home, ".nvm");
    const nodeDir = path.join(nvmDir, "versions", "node");
    if (fixture.createVersionsDir !== false) mkdirSync(nodeDir, { recursive: true });
    for (const version of fixture.versions ?? []) {
        mkdirSync(path.join(nodeDir, version, "bin"), { recursive: true });
        writeFileSync(path.join(nodeDir, version, "bin", "node"), "#!/bin/sh\n");
        chmodSync(path.join(nodeDir, version, "bin", "node"), 0o755);
    }
    for (const [version, shape] of Object.entries(fixture.nodeless ?? {})) {
        mkdirSync(path.join(nodeDir, version, shape === "empty-bin" ? "bin" : ""), {
            recursive: true,
        });
    }
    for (const [name, value] of Object.entries(fixture.aliases ?? {})) {
        const file = path.join(nvmDir, "alias", name);
        mkdirSync(path.dirname(file), { recursive: true });
        writeFileSync(file, value);
    }
    const blockFile = path.join(home, "block.zsh");
    writeFileSync(blockFile, partial);
    const sandbox = {
        home,
        nvmDir,
        blockFile,
        cleanup: () => rmSync(home, { recursive: true, force: true }),
    };
    sandboxes.push(sandbox);
    return sandbox;
}

function runZsh(
    sandbox: Sandbox,
    script: string,
    env: Record<string, string | undefined> = {},
): { stdout: string; stderr: string; exitCode: number } {
    const merged = { HOME: sandbox.home, NVM_DIR: sandbox.nvmDir, PATH: "/fake/bin", ...env };
    const result = Bun.spawnSync([zsh, "-f", "-c", script], {
        cwd: sandbox.home,
        env: Object.fromEntries(Object.entries(merged).filter(([, value]) => value !== undefined)),
        stdin: "ignore",
        stdout: "pipe",
        stderr: "pipe",
    });
    return {
        stdout: result.stdout.toString(),
        stderr: result.stderr.toString(),
        exitCode: result.exitCode,
    };
}

// PATH is a nonexistent directory, so any external command in the block fails loudly.
function resolvePath(
    sandbox: Sandbox,
    env: Record<string, string | undefined> = {},
): { path: string[]; stderr: string } {
    const result = runZsh(
        sandbox,
        `source ${JSON.stringify(sandbox.blockFile)}; print -r -- "$PATH"`,
        env,
    );
    expect(result.exitCode).toBe(0);
    return { path: result.stdout.replace(/\n$/, "").split(":"), stderr: result.stderr };
}

function firstEntry(sandbox: Sandbox, env: Record<string, string | undefined> = {}): string {
    const { path: entries, stderr } = resolvePath(sandbox, env);
    expect(stderr).toBe("");
    return entries[0].replace(path.join(sandbox.nvmDir, "versions", "node") + "/", "");
}

function selected(fixture: Fixture): string {
    const sandbox = makeSandbox(fixture);
    return firstEntry(sandbox);
}

describe("alias resolution", () => {
    const installed = ["v24.18.0", "v26.13.1", "v26.20.0"];

    test("exact version without v prefix", () => {
        expect(selected({ versions: installed, aliases: { default: "26.13.1" } })).toBe(
            "v26.13.1/bin",
        );
    });

    test("exact version with v prefix and trailing newline", () => {
        expect(selected({ versions: installed, aliases: { default: "v26.13.1\n" } })).toBe(
            "v26.13.1/bin",
        );
    });

    test("lts alias chain, with decoy files a glob would match", () => {
        expect(
            selected({
                versions: installed,
                aliases: {
                    default: "lts/*",
                    "lts/*": "lts/lithium",
                    "lts/lithium": "v26.13.1",
                    "lts/other": "v24.18.0",
                },
            }),
        ).toBe("v26.13.1/bin");
    });

    test("major only picks the highest installed of that major, numerically", () => {
        expect(
            selected({
                versions: ["v24.9.0", "v24.18.0", "v24.21.0", "v240.1.0", "v26.13.1"],
                aliases: { default: "24" },
            }),
        ).toBe("v24.21.0/bin");
    });

    test("major with v prefix", () => {
        expect(selected({ versions: installed, aliases: { default: "v24" } })).toBe("v24.18.0/bin");
    });

    test("pinned version missing falls back to its major", () => {
        expect(selected({ versions: installed, aliases: { default: "24.12.0" } })).toBe(
            "v24.18.0/bin",
        );
    });

    test("chain ending in a version of an uninstalled major falls back to the highest", () => {
        expect(
            selected({
                versions: ["v9.11.2", "v24.18.0", "v26.13.1"],
                aliases: { default: "lts/*", "lts/*": "lts/ancient", "lts/ancient": "v22.1.0" },
            }),
        ).toBe("v26.13.1/bin");
    });

    for (const [label, aliases] of [
        ["missing", {}],
        ["empty", { default: "" }],
        ["node", { default: "node" }],
        ["stable", { default: "stable" }],
        ["a name with no alias file", { default: "lts/nothing" }],
    ] as const) {
        test(`alias ${label} selects the highest installed version`, () => {
            expect(selected({ versions: ["v9.11.2", "v24.18.0", "v26.13.1"], aliases })).toBe(
                "v26.13.1/bin",
            );
        });
    }

    test("alias cycle stops and selects the highest installed version", () => {
        expect(
            selected({
                versions: installed,
                aliases: { default: "a", a: "b", b: "a" },
            }),
        ).toBe("v26.20.0/bin");
    });

    test("an alias directory is not read as a file", () => {
        expect(
            selected({
                versions: installed,
                aliases: { default: "lts", "lts/x": "v24.18.0" },
            }),
        ).toBe("v26.20.0/bin");
    });

    test("NVM_DIR defaults to ~/.nvm", () => {
        const sandbox = makeSandbox({ versions: installed, aliases: { default: "24" } });
        expect(firstEntry(sandbox, { NVM_DIR: undefined })).toBe("v24.18.0/bin");
    });
});

describe("a version directory without bin/node is not installed", () => {
    const installed = ["v24.18.0", "v24.21.0", "v26.20.0"];

    for (const shape of ["no-bin", "empty-bin"] as const) {
        function resolved(fixture: Fixture): string[] {
            const sandbox = makeSandbox(fixture);
            const { path: entries, stderr } = resolvePath(sandbox);
            expect(stderr).toBe("");
            const nodeDir = path.join(sandbox.nvmDir, "versions", "node") + "/";
            return entries.map((entry) => entry.replace(nodeDir, ""));
        }

        test(`${shape}: the default alias naming it falls back to its major`, () => {
            const entries = resolved({
                versions: installed,
                nodeless: { "v26.13.1": shape },
                aliases: { default: "v26.13.1" },
            });
            expect(entries[0]).toBe("v26.20.0/bin");
            expect(entries).not.toContain("v26.13.1/bin");
        });

        test(`${shape}: the major fallback skips it`, () => {
            const entries = resolved({
                versions: installed,
                nodeless: { "v26.99.0": shape },
                aliases: { default: "26" },
            });
            expect(entries[0]).toBe("v26.20.0/bin");
            expect(entries).not.toContain("v26.99.0/bin");
        });

        test(`${shape}: the highest-version fallback skips it`, () => {
            const entries = resolved({
                versions: installed,
                nodeless: { "v27.0.0": shape },
                aliases: { default: "node" },
            });
            expect(entries[0]).toBe("v26.20.0/bin");
            expect(entries).not.toContain("v27.0.0/bin");
        });

        test(`${shape}: with no other version PATH is unchanged`, () => {
            expect(
                resolved({ nodeless: { "v26.13.1": shape }, aliases: { default: "v26.13.1" } }),
            ).toEqual(["/fake/bin"]);
        });
    }
});

describe("no Node installed", () => {
    for (const [label, fixture] of [
        ["versions/node missing", { createVersionsDir: false }],
        ["versions/node empty", {}],
        ["NVM_DIR missing alias and versions", { createVersionsDir: false, aliases: {} }],
    ] as const) {
        test(label, () => {
            const sandbox = makeSandbox(fixture);
            const result = resolvePath(sandbox);
            expect(result.path).toEqual(["/fake/bin"]);
            expect(result.stderr).toBe("");
        });
    }

    test("NVM_DIR pointing nowhere", () => {
        const sandbox = makeSandbox();
        const result = resolvePath(sandbox, { NVM_DIR: path.join(sandbox.home, "nope") });
        expect(result.path).toEqual(["/fake/bin"]);
        expect(result.stderr).toBe("");
    });
});

describe("entry appears once", () => {
    const fixture = { versions: ["v26.13.1"], aliases: { default: "26.13.1" } };

    test("moves an earlier copy to the front", () => {
        const sandbox = makeSandbox(fixture);
        const entry = path.join(sandbox.nvmDir, "versions", "node", "v26.13.1", "bin");
        const result = resolvePath(sandbox, { PATH: `/fake/bin:${entry}:/usr/bin` });
        expect(result.path).toEqual([entry, "/fake/bin", "/usr/bin"]);
    });

    test("collapses duplicates", () => {
        const sandbox = makeSandbox(fixture);
        const entry = path.join(sandbox.nvmDir, "versions", "node", "v26.13.1", "bin");
        const result = resolvePath(sandbox, { PATH: `${entry}:/usr/bin:${entry}` });
        expect(result.path).toEqual([entry, "/usr/bin"]);
    });

    test("sourcing twice keeps one entry", () => {
        const sandbox = makeSandbox(fixture);
        const result = runZsh(
            sandbox,
            `source ${JSON.stringify(sandbox.blockFile)}; source ${JSON.stringify(sandbox.blockFile)}; print -r -- "$PATH"`,
        );
        const entry = path.join(sandbox.nvmDir, "versions", "node", "v26.13.1", "bin");
        expect(result.stdout).toBe(`${entry}:/fake/bin\n`);
    });
});

describe("block hygiene", () => {
    const fixture = {
        versions: ["v24.18.0", "v26.13.1"],
        aliases: { default: "lts/*", "lts/*": "v26.13.1" },
    };

    test("prints nothing", () => {
        const sandbox = makeSandbox(fixture);
        const result = runZsh(sandbox, `source ${JSON.stringify(sandbox.blockFile)}`);
        expect(result).toEqual({ stdout: "", stderr: "", exitCode: 0 });
    });

    for (const unreadable of ["default", "x"]) {
        test(`prints nothing when the ${unreadable} alias file is unreadable`, () => {
            const sandbox = makeSandbox({
                versions: ["v24.18.0", "v26.13.1"],
                aliases: { default: "x", x: "v24.18.0" },
            });
            const file = path.join(sandbox.nvmDir, "alias", unreadable);
            chmodSync(file, 0o000);
            try {
                const result = runZsh(sandbox, `source ${JSON.stringify(sandbox.blockFile)}`);
                expect(result).toEqual({ stdout: "", stderr: "", exitCode: 0 });
                // the highest version, not the v24.18.0 a readable alias would pick
                expect(firstEntry(sandbox)).toBe("v26.13.1/bin");
            } finally {
                chmodSync(file, 0o644);
            }
        });
    }

    test("leaves no parameters and no changed options behind", () => {
        const sandbox = makeSandbox(fixture);
        const snapshot = "print -rl -- ${(ok)parameters}; print '---'; setopt";
        const script = `${snapshot}; print '==='; source ${JSON.stringify(sandbox.blockFile)}; ${snapshot}`;
        const result = runZsh(sandbox, script);
        expect(result.stderr).toBe("");
        const [before, after] = result.stdout.split("===\n");
        expect(after).toBe(before);
    });

    test("runs under the user's own option set", () => {
        const sandbox = makeSandbox(fixture);
        const result = runZsh(
            sandbox,
            `setopt ksharrays globsubst nullglob nomatch; source ${JSON.stringify(sandbox.blockFile)}; print -r -- "$PATH"`,
        );
        expect(result.stderr).toBe("");
        expect(result.stdout).toBe(
            `${path.join(sandbox.nvmDir, "versions", "node", "v26.13.1", "bin")}:/fake/bin\n`,
        );
    });

    test("forks nothing: no command substitution except file reads, no pipes", () => {
        expect(partial).not.toMatch(/\$\((?!<)/);
        expect(partial).not.toMatch(/`/);
        expect(partial).not.toMatch(/(?<![-\w])[<>]\(/);
        expect(partial).not.toMatch(/(^|[;&|{])[ \t]*\((?![()])/m);
        expect(partial).not.toMatch(/[^|]\|[ \n]|\bls\b|\bsort\b|\btail\b/);
    });
});

describe(".zshrc", () => {
    const arches = ["arm64", "amd64"];

    for (const arch of arches) {
        test(`darwin ${arch} holds the partial once and no sort -V pre-seed`, () => {
            const rendered = renderTemplate(zshrcTemplate, {
                chezmoi: { os: "darwin", arch, homeDir: "/home/example" },
            });
            expect(rendered.split(partial).length - 1).toBe(1);
            expect(rendered).not.toContain("sort -V");
            expect(rendered.indexOf("source $ZSH/oh-my-zsh.sh")).toBeLessThan(
                rendered.indexOf(partial),
            );
        });
    }
});

const zprofileTemplate = path.join(repositoryRoot, "modify_dot_zprofile.tmpl");
const BEGIN = "# >>> dotfiles: nvm default node >>>";
const END = "# <<< dotfiles: nvm default node <<<";
const managedBlock = `${BEGIN}\n${partial}${END}\n`;

type MergeResult = { stdout: string; stderr: string; exitCode: number };

let mergeScript: string | undefined;

function merge(input: string): MergeResult {
    mergeScript ??= renderTemplate(zprofileTemplate, {});
    const sandbox = makeSandbox();
    const scriptFile = path.join(sandbox.home, "modify_dot_zprofile.sh");
    writeFileSync(scriptFile, mergeScript);
    const result = Bun.spawnSync(["sh", scriptFile], {
        cwd: sandbox.home,
        env: { PATH: process.env.PATH ?? "", TMPDIR: sandbox.home },
        stdin: Buffer.from(input),
        stdout: "pipe",
        stderr: "pipe",
    });
    return {
        stdout: result.stdout.toString(),
        stderr: result.stderr.toString(),
        exitCode: result.exitCode,
    };
}

describe("modify_dot_zprofile merge", () => {
    const dockerLine =
        "source /home/example/.docker/init-zsh.sh || true # Added by Docker Desktop\n";
    const toolboxLine =
        'export PATH="$PATH:/home/example/Library/Application Support/JetBrains/Toolbox/scripts"\n';

    test("empty input yields only the block", () => {
        expect(merge("")).toEqual({ stdout: managedBlock, stderr: "", exitCode: 0 });
    });

    test("block follows a Docker Desktop line", () => {
        expect(merge(dockerLine).stdout).toBe(dockerLine + managedBlock);
    });

    test("block follows a JetBrains Toolbox line", () => {
        expect(merge(toolboxLine).stdout).toBe(toolboxLine + managedBlock);
    });

    test("other lines survive byte for byte", () => {
        const input = "# note\n\n  indented\ttab  \nlast\r\n";
        expect(merge(input).stdout).toBe(input + managedBlock);
    });

    test("block already present, once, is rewritten in place at the end", () => {
        expect(merge(dockerLine + managedBlock).stdout).toBe(dockerLine + managedBlock);
    });

    test("block present twice collapses to one, last", () => {
        const input = managedBlock + dockerLine + managedBlock + toolboxLine;
        expect(merge(input).stdout).toBe(dockerLine + toolboxLine + managedBlock);
    });

    test("a line appended after the block keeps its place and the block moves to the end", () => {
        expect(merge(dockerLine + managedBlock + toolboxLine).stdout).toBe(
            dockerLine + toolboxLine + managedBlock,
        );
    });

    test("a stale block body is replaced", () => {
        const stale = `${BEGIN}\nold body\n${END}\n`;
        expect(merge(dockerLine + stale).stdout).toBe(dockerLine + managedBlock);
    });

    test("a missing final newline is added and nothing else changes", () => {
        expect(merge("export A=1").stdout).toBe("export A=1\n" + managedBlock);
    });

    test("merging its own output changes nothing", () => {
        const once = merge(dockerLine + toolboxLine).stdout;
        expect(merge(once).stdout).toBe(once);
    });

    test("an unterminated block fails with empty stdout and names ~/.zprofile", () => {
        const result = merge(`${dockerLine}${BEGIN}\nhalf a block\n`);
        expect(result.exitCode).not.toBe(0);
        expect(result.stdout).toBe("");
        expect(result.stderr).toContain("~/.zprofile");
    });

    test("an end marker without a begin marker is an ordinary line", () => {
        expect(merge(END + "\n").stdout).toBe(END + "\n" + managedBlock);
    });
});

// /etc/zprofile's real path_helper reorders PATH here: system paths first, the
// inherited entries after them. The control run proves it did, so the assertions
// about ~/.zprofile are not vacuous.
describe.skipIf(!existsSync("/etc/zprofile"))("login shells with the real path_helper", () => {
    const version = "v26.13.1";

    function loginSandbox(zprofile: string, zshrc?: string) {
        const sandbox = makeSandbox({ versions: [version], aliases: { default: "26.13.1" } });
        const nvmBin = path.join(sandbox.nvmDir, "versions", "node", version, "bin");
        const brewBin = path.join(sandbox.home, "homebrew", "bin");
        for (const [dir, label] of [
            [nvmBin, "nvm"],
            [brewBin, "homebrew"],
        ] as const) {
            mkdirSync(dir, { recursive: true });
            writeFileSync(path.join(dir, "node"), `#!/bin/sh\necho ${label}\n`);
            chmodSync(path.join(dir, "node"), 0o755);
        }
        writeFileSync(path.join(sandbox.home, ".zprofile"), zprofile);
        if (zshrc !== undefined) writeFileSync(path.join(sandbox.home, ".zshrc"), zshrc);
        const inherited = [brewBin, "/opt/homebrew/bin", nvmBin, "/usr/bin", "/bin"].join(":");
        return { sandbox, nvmBin, brewBin, inherited };
    }

    function login(sandbox: Sandbox, inherited: string, flags: string[]) {
        const result = Bun.spawnSync(
            [
                "env",
                "-i",
                `HOME=${sandbox.home}`,
                `PATH=${inherited}`,
                zsh,
                ...flags,
                "-c",
                'print -r -- "$PATH"; command node',
            ],
            { cwd: sandbox.home, stdin: "ignore", stdout: "pipe", stderr: "pipe" },
        );
        const [pathLine, node] = result.stdout.toString().split("\n");
        return { entries: pathLine.split(":"), node, stderr: result.stderr.toString() };
    }

    test("control: without the block path_helper pushes nvm's entry behind the system paths", () => {
        const { sandbox, nvmBin, brewBin, inherited } = loginSandbox("");
        const { entries, node } = login(sandbox, inherited, ["-l"]);
        expect(entries.indexOf(nvmBin)).toBeGreaterThan(entries.indexOf("/usr/bin"));
        expect(entries.indexOf(nvmBin)).toBeGreaterThan(entries.indexOf(brewBin));
        // A real node in a system dir may shadow both fakes, so only nvm's loss is asserted.
        expect(node).not.toBe("nvm");
    });

    test("with the merged ~/.zprofile nvm's default bin is first, once, ahead of Homebrew", () => {
        const { sandbox, nvmBin, inherited } = loginSandbox(merge("").stdout);
        const { entries, node, stderr } = login(sandbox, inherited, ["-l"]);
        expect(stderr).toBe("");
        expect(entries[0]).toBe(nvmBin);
        expect(entries.filter((entry) => entry === nvmBin)).toHaveLength(1);
        expect(entries.indexOf(nvmBin)).toBeLessThan(entries.indexOf("/opt/homebrew/bin"));
        expect(entries.indexOf(nvmBin)).toBeLessThan(entries.indexOf("/usr/local/bin"));
        expect(node).toBe("nvm");
    });

    test("the next merge keeps the managed block ahead of an installer line appended after it", () => {
        const installer = 'export PATH="/opt/homebrew/bin:$PATH"\n';
        const first = merge(installer).stdout;
        const { sandbox, nvmBin, inherited } = loginSandbox(merge(first + installer).stdout);
        expect(login(sandbox, inherited, ["-l"]).entries[0]).toBe(nvmBin);
    });

    test("interactive and non-interactive login shells put the same entry first, once", () => {
        // .zshrc holds the same rendered partial dot_zshrc.tmpl includes, so -l -i runs both files.
        const { sandbox, nvmBin, inherited } = loginSandbox(merge("").stdout, partial);
        const plain = login(sandbox, inherited, ["-l"]);
        const interactive = login(sandbox, inherited, ["-l", "-i"]);
        expect(interactive.entries[0]).toBe(plain.entries[0]);
        expect(interactive.entries[0]).toBe(nvmBin);
        expect(interactive.entries.filter((entry) => entry === nvmBin)).toHaveLength(1);
    });
});

process.on("exit", () => {
    for (const sandbox of sandboxes) sandbox.cleanup();
});
