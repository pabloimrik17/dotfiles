import { afterAll, describe, expect, test } from "bun:test";
import { chmodSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { renderTemplate } from "./support/render-template";

const zshrc = renderTemplate(path.resolve(import.meta.dir, "../dot_zshrc.tmpl"), {
    chezmoi: { os: "darwin", arch: "arm64", homeDir: "/home/example" },
});
const block = zshrc.match(/^# >>> default editor >>>$[\s\S]*?^# <<< default editor <<<$/m)?.[0];
if (!block) throw new Error("Missing default editor block");

const zsh = Bun.which("zsh");
if (!zsh) throw new Error("zsh not found");

const directories: string[] = [];
afterAll(() => {
    for (const directory of directories) rmSync(directory, { recursive: true, force: true });
});

// Stubs go in their own dir; PATH is that dir plus /usr/bin:/bin, never the caller's.
function sandbox() {
    const home = mkdtempSync(path.join(tmpdir(), "default-editor-test-"));
    directories.push(home);
    return home;
}

function stub(directory: string, name: string, body = "") {
    const file = path.join(directory, name);
    writeFileSync(file, `#!/bin/sh\n${body}\n`);
    chmodSync(file, 0o755);
}

function run(script: string, home: string, stubs: string, ssh: string | undefined) {
    const result = Bun.spawnSync([zsh, "-f", "-c", script], {
        cwd: home,
        env: {
            PATH: `${stubs}:/usr/bin:/bin`,
            HOME: home,
            ...(ssh === undefined ? {} : { SSH_CONNECTION: ssh }),
        },
        stdin: "ignore",
        stdout: "pipe",
        stderr: "pipe",
    });
    return {
        status: result.exitCode,
        stdout: result.stdout.toString(),
        stderr: result.stderr.toString(),
    };
}

function editors(webstorm: boolean, ssh: string | undefined) {
    const home = sandbox();
    const stubs = path.join(home, "stubs");
    Bun.spawnSync(["mkdir", stubs]);
    if (webstorm) stub(stubs, "webstorm");
    const result = run(`${block}\nprint -r -- "$EDITOR|$VISUAL"`, home, stubs, ssh);
    expect(result.status).toBe(0);
    return result.stdout.trim();
}

describe("default editor block", () => {
    test("webstorm on PATH, SSH_CONNECTION unset", () => {
        expect(editors(true, undefined)).toBe("webstorm -e --wait|webstorm -e --wait");
    });

    test("webstorm on PATH, SSH_CONNECTION empty counts as not SSH", () => {
        expect(editors(true, "")).toBe("webstorm -e --wait|webstorm -e --wait");
    });

    test("webstorm on PATH, SSH_CONNECTION set", () => {
        expect(editors(true, "10.0.0.1 1234 10.0.0.2 22")).toBe("vim|vim");
    });

    test("no webstorm, SSH_CONNECTION unset", () => {
        expect(editors(false, undefined)).toBe("vim|vim");
    });

    test("no webstorm, SSH_CONNECTION set", () => {
        expect(editors(false, "10.0.0.1 1234 10.0.0.2 22")).toBe("vim|vim");
    });

    test("webstorm added to PATH before the block counts", () => {
        const home = sandbox();
        const late = path.join(home, "late");
        Bun.spawnSync(["mkdir", late]);
        stub(late, "webstorm");
        const result = run(
            `PATH="${late}:$PATH"\n${block}\nprint -r -- "$EDITOR"`,
            home,
            "/nonexistent",
            undefined,
        );
        expect(result.stdout.trim()).toBe("webstorm -e --wait");
    });

    test("git is not needed by the block", () => {
        const git = Bun.which("git");
        expect(git).toBeTruthy();
        const home = sandbox();
        const stubs = path.join(home, "stubs");
        Bun.spawnSync(["mkdir", stubs]);
        symlinkSync(git as string, path.join(stubs, "git"));
        expect(run(`${block}\nprint -r -- "$EDITOR"`, home, stubs, undefined).stdout.trim()).toBe(
            "vim",
        );
    });
});

describe("placement in the zshrc", () => {
    const start = zshrc.indexOf(block);

    test("after every PATH change", () => {
        const changes = [...zshrc.matchAll(/^[ \t]*(?:export[ \t]+)?PATH=|^[ \t]*path=\(/gm)];
        expect(changes.length).toBeGreaterThan(0);
        for (const change of changes) expect(change.index).toBeLessThan(start);
    });

    test("before the agent shell block", () => {
        expect(start).toBeGreaterThan(-1);
        expect(start).toBeLessThan(zshrc.indexOf("# >>> agent shell >>>"));
    });

    test("the old code --wait exports are gone", () => {
        expect(zshrc).not.toContain("code --wait");
    });
});

describe("zshconfig alias", () => {
    test("splits EDITOR into words and opens ~/.zshrc", () => {
        const home = sandbox();
        const stubs = path.join(home, "stubs");
        Bun.spawnSync(["mkdir", stubs]);
        stub(stubs, "stub", 'printf "%s\\n" "$@"');
        const alias = zshrc.match(/^alias zshconfig=.*$/m)?.[0];
        if (!alias) throw new Error("Missing zshconfig alias");
        const result = run(
            `${alias}\nEDITOR="stub -e --wait"\neval zshconfig`,
            home,
            stubs,
            undefined,
        );
        expect(result.stdout.split("\n").filter(Boolean)).toEqual([
            "-e",
            "--wait",
            `${home}/.zshrc`,
        ]);
    });
});
