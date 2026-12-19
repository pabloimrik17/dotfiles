import { afterAll, describe, expect, test } from "bun:test";
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { renderTemplate } from "./support/render-template";

const zshrc = renderTemplate(path.resolve(import.meta.dir, "../dot_zshrc.tmpl"), {
    chezmoi: { os: "darwin", arch: "arm64", homeDir: "/home/example" },
});

const zsh = Bun.which("zsh");
if (!zsh) throw new Error("zsh not found");

const home = mkdtempSync(path.join(tmpdir(), "default-editor-test-"));
const stubs = path.join(home, "stubs");
mkdirSync(stubs);
afterAll(() => rmSync(home, { recursive: true, force: true }));

function run(script: string, env: Record<string, string> = {}) {
    const result = Bun.spawnSync([zsh as string, "-f", "-c", script], {
        cwd: home,
        env: { PATH: `${stubs}:/usr/bin:/bin`, HOME: home, ...env },
        stdin: "ignore",
        stdout: "pipe",
        stderr: "pipe",
    });
    expect(result.stderr.toString()).toBe("");
    expect(result.exitCode).toBe(0);
    return result.stdout.toString().trim().split("\n");
}

describe("default editor", () => {
    const exports = zshrc.match(/^[ \t]*export (?:EDITOR|VISUAL)=.*$/gm) ?? [];

    test("EDITOR and VISUAL are each set once", () => {
        expect(exports).toHaveLength(2);
    });

    test("both are vim, whatever the shell inherited", () => {
        const script = [...exports, 'print -rl -- "$EDITOR" "$VISUAL"'].join("\n");
        expect(run(script, { EDITOR: "inherited", VISUAL: "inherited" })).toEqual(["vim", "vim"]);
    });
});

describe("zshconfig alias", () => {
    const alias = zshrc.match(/^alias zshconfig=.*$/m)?.[0];
    if (!alias) throw new Error("Missing zshconfig alias");
    const stub = path.join(stubs, "stub-editor");
    writeFileSync(stub, '#!/bin/sh\nprintf "%s\\n" "$@"\n');
    chmodSync(stub, 0o755);

    test("opens ~/.zshrc with a plain EDITOR", () => {
        expect(run(`${alias}\neval zshconfig`, { EDITOR: "stub-editor" })).toEqual([
            `${home}/.zshrc`,
        ]);
    });

    test("splits an EDITOR that has flags", () => {
        expect(run(`${alias}\neval zshconfig`, { EDITOR: "stub-editor --wait" })).toEqual([
            "--wait",
            `${home}/.zshrc`,
        ]);
    });
});
