import { afterEach, describe, expect, test } from "bun:test";
import { mkdir, mkdtemp, open, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { renderTemplate } from "./support/render-template";
import {
    cleanupTemporaryDirectories,
    executable,
    repositoryRoot,
    temporaryDirectories,
} from "./support/toolchain-sandbox";

const stubbed = ["defaults", "killall", "chflags"];
const groups = ["Finder", "Dock", "Trackpad", "Keyboard", "Hot corners", "Misc"];

// Replies to terminal queries (OSC 11 background colour, cursor position) that an
// earlier step left in the input buffer.
const terminalReplies = "\x1b]11;rgb:1e1e/1e1e/2e2e\x1b\\\x1b]11;rgb:1e1e/1e1e/2e2e\x07\x1b[56;1R";

const rendered = renderTemplate(
    path.join(repositoryRoot, "run_once_configure-macos-defaults.sh.tmpl"),
    { chezmoi: { os: "darwin" } },
);

afterEach(cleanupTemporaryDirectories);

// A null reply creates no stand-in file: there is no terminal unless the caller puts
// one at `tty`.
async function prepareScript(reply: string | null) {
    const root = await mkdtemp(path.join(tmpdir(), "macos-defaults-test-"));
    temporaryDirectories.push(root);
    const bin = path.join(root, "bin");
    const home = path.join(root, "home");
    const log = path.join(root, "log");
    const tty = path.join(root, "terminal");
    await mkdir(home);
    await writeFile(log, "");
    if (reply !== null) await writeFile(tty, reply);
    for (const name of stubbed) {
        await executable(path.join(bin, name), `echo "${name} $*" >> "$STUB_LOG"`);
    }

    // Built from scratch: an inherited BASH_ENV or exported function could bypass the stubs.
    const env = { PATH: `${bin}:/usr/bin:/bin`, HOME: home, STUB_LOG: log };
    const resolved = Bun.spawnSync(["/bin/bash", "-c", `command -v ${stubbed.join(" ")}`], { env })
        .stdout.toString()
        .trim()
        .split("\n");
    const expected = stubbed.map((name) => path.join(bin, name));
    if (resolved.join() !== expected.join()) {
        throw new Error(`Refusing to run: commands resolve to ${resolved.join(", ")}`);
    }
    // The PATH stubs cannot intercept a call by absolute path.
    if (new RegExp(`/s?bin/(${stubbed.join("|")})\\b`).test(rendered)) {
        throw new Error("Refusing to run: the script calls a stubbed command by absolute path");
    }

    // A /dev/tty left in the script would make the test wait on a real terminal.
    expect(rendered).toContain("/dev/tty");
    const source = rendered.replaceAll("/dev/tty", tty);
    expect(source).not.toContain("/dev/tty");
    const script = path.join(root, "configure.sh");
    await writeFile(script, source);
    return { root, env, script, log, tty };
}

// A null reply leaves no terminal, so the reads fail. With a string, every read reopens
// the stand-in file: all six groups get its first line, which needs a newline or read
// fails at end of file.
async function runScript(reply: string | null) {
    const { root, env, script, log } = await prepareScript(reply);
    const result = Bun.spawnSync(["/bin/bash", script], {
        cwd: root,
        env,
        stdin: "ignore",
        stdout: "pipe",
        stderr: "pipe",
        timeout: 4_000,
    });
    expect(result.exitCode).toBe(0);
    return {
        stdout: result.stdout.toString(),
        stderr: result.stderr.toString(),
        log: await readFile(log, "utf8"),
    };
}

const applied = (group: string) => `${group} settings applied.`;
const skipped = (group: string) => `Skipping ${group} settings.`;

describe("each group shows its question before waiting", () => {
    test.each([
        ["n\n", skipped],
        ["\n", applied],
    ] as const)("reply %j: six questions, each before its outcome", async (reply, outcome) => {
        const { stdout, stderr } = await runScript(reply);
        expect(stderr).not.toContain("No TTY available");
        for (const group of groups) {
            const question = stdout.indexOf(`Apply ${group} settings? [Y/n]`);
            expect(question, group).toBeGreaterThan(-1);
            expect(stdout.indexOf(outcome(group)), group).toBeGreaterThan(question);
        }
    });

    test("no answer is written until its question is on stdout", async () => {
        const { root, env, script, tty } = await prepareScript(null);
        expect(Bun.spawnSync(["/usr/bin/mkfifo", tty]).exitCode).toBe(0);
        // Held open for reading and writing, so no open blocks and no read sees end of file
        // between one answer and the next.
        const terminal = await open(tty, "r+");
        const child = Bun.spawn(["/bin/bash", script], {
            cwd: root,
            env,
            stdin: "ignore",
            stdout: "pipe",
            stderr: "pipe",
            timeout: 4_000,
            killSignal: "SIGKILL",
        });
        try {
            const reader = child.stdout.getReader();
            const decoder = new TextDecoder();
            let stdout = "";
            for (const group of groups) {
                const question = `Apply ${group} settings? [Y/n]`;
                while (!stdout.includes(question)) {
                    const { done, value } = await reader.read();
                    if (done) break;
                    stdout += decoder.decode(value, { stream: true });
                }
                expect(stdout, group).toContain(question);
                await terminal.write("n\n");
            }
            while (!(await reader.read()).done);
            expect(await child.exited).toBe(0);
            expect(await new Response(child.stderr).text()).not.toContain("No TTY available");
        } finally {
            child.kill("SIGKILL");
            await child.exited;
            await terminal.close();
        }
    });
});

describe("a group without a terminal answers no", () => {
    test("six warnings, no write and no restart", async () => {
        const { stderr, log } = await runScript(null);
        expect(stderr.match(/No TTY available/g)).toHaveLength(groups.length);
        expect(log).toBe("");
    });
});

describe("leftover terminal replies do not change the answer", () => {
    test("replies before n skip every group", async () => {
        const { stdout, stderr, log } = await runScript(`${terminalReplies}n\n`);
        expect(stderr).not.toContain("No TTY available");
        for (const group of groups) {
            expect(stdout).toContain(skipped(group));
            expect(stdout).not.toContain(applied(group));
        }
        expect(log).toBe("");
    });

    test("replies before a plain Enter apply every group", async () => {
        const { stdout, stderr, log } = await runScript(`${terminalReplies}\n`);
        expect(stderr).not.toContain("No TTY available");
        for (const group of groups) expect(stdout).toContain(applied(group));
        expect(log).toContain("defaults write ");
        expect(log).toContain("killall Finder\n");
        expect(log).toContain("killall Dock\n");
    });
});
