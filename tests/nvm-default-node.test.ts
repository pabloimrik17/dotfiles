import { describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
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

    test("prints nothing when alias files are unreadable", () => {
        const sandbox = makeSandbox({ versions: ["v26.13.1"], aliases: { default: "x", x: "y" } });
        const result = runZsh(sandbox, `source ${JSON.stringify(sandbox.blockFile)}`);
        expect(result).toEqual({ stdout: "", stderr: "", exitCode: 0 });
    });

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

process.on("exit", () => {
    for (const sandbox of sandboxes) sandbox.cleanup();
});
