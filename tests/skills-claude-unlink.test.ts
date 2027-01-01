import { afterEach, describe, expect, setDefaultTimeout, test } from "bun:test";
import {
    chmodSync,
    copyFileSync,
    existsSync,
    lstatSync,
    mkdirSync,
    mkdtempSync,
    readFileSync,
    readlinkSync,
    rmSync,
    symlinkSync,
    writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { installerTemplate, renderTemplate } from "./support/render-template";
import { render, run, scriptHelpers, withoutHostState } from "./support/toolchain-sandbox";

const repositoryRoot = path.resolve(import.meta.dir, "..");
const helperPath = path.join("dot_local", "bin", "executable_skills-claude-unlink.tmpl");
const npxStub = path.join(repositoryRoot, "tests", "fixtures", "skills-npx-stub.sh");

setDefaultTimeout(30_000);

const temporaryDirectories: string[] = [];

afterEach(() => {
    for (const directory of temporaryDirectories.splice(0)) {
        rmSync(directory, { recursive: true, force: true });
    }
});

function temporaryDirectory(): string {
    const directory = mkdtempSync(path.join(tmpdir(), "skills-claude-unlink-"));
    temporaryDirectories.push(directory);
    return directory;
}

function writeExecutable(file: string, source: string): void {
    writeFileSync(file, source);
    chmodSync(file, 0o755);
}

let renderedHelper: string | undefined;
function helper(): string {
    renderedHelper ??= renderTemplate(path.join(repositoryRoot, helperPath), {});
    return renderedHelper;
}

function helperNames(script: string): string[] {
    const body = script.match(/^names=\(\n([\s\S]*?)^\)$/m)?.[1];
    expect(body, "names array").toBeDefined();
    return [...body!.matchAll(/'([^']+)'/g)].map((match) => match[1]!).sort();
}

function updateExtraSource(): string {
    const zshrc = readFileSync(path.join(repositoryRoot, "dot_zshrc.tmpl"), "utf8");
    const source = zshrc.match(
        /^_update_extra_step\(\) \{[\s\S]*?^update-extra\(\) \{[\s\S]*?^\}$/m,
    );
    expect(source, "update-extra source").not.toBeNull();
    return source![0];
}

type Machine = ReturnType<typeof machine>;

function machine() {
    const root = temporaryDirectory();
    const home = path.join(root, "home");
    const bin = path.join(root, "bin");
    const claude = path.join(home, ".claude", "skills");
    const agents = path.join(home, ".agents", "skills");
    mkdirSync(bin);
    mkdirSync(home);
    return { root, home, bin, claude, agents };
}

// Every command of update-extra but npx and the helper only records its name.
function updateExtra(
    { root, home, bin }: Machine,
    env: Record<string, string> = {},
): { exitCode: number; stdout: string; stderr: string; ran: string[] } {
    const log = path.join(root, "ran.log");
    for (const command of ["gh", "git", "curl", "tv", "npm"]) {
        writeExecutable(path.join(bin, command), `#!/bin/sh\necho ${command} >>"$RAN_LOG"\n`);
    }
    copyFileSync(npxStub, path.join(bin, "npx"));
    chmodSync(path.join(bin, "npx"), 0o755);
    writeExecutable(path.join(bin, "skills-claude-unlink"), helper());
    const script = path.join(root, "update-extra.zsh");
    writeFileSync(script, `${updateExtraSource()}\nupdate-extra\n`);
    const result = run(["/bin/zsh", "-f", script], {
        HOME: home,
        PATH: `${bin}:/usr/bin:/bin`,
        TMPDIR: root,
        NPX_LOG: path.join(root, "npx.log"),
        SKILLS_STATE: path.join(root, "skills.json"),
        RAN_LOG: log,
        ...env,
    });
    return { ...result, ran: readFileSync(log, "utf8").split("\n").filter(Boolean) };
}

function present(file: string): boolean {
    return lstatSync(file, { throwIfNoEntry: false }) !== undefined;
}

function skillFolder(directory: string, name: string): string {
    const folder = path.join(directory, name);
    mkdirSync(folder, { recursive: true });
    writeFileSync(path.join(folder, "SKILL.md"), name);
    return folder;
}

function link({ claude }: Machine, name: string, target: string): string {
    mkdirSync(claude, { recursive: true });
    symlinkSync(target, path.join(claude, name));
    return path.join(claude, name);
}

describe("update-extra removes leaked Claude Code skill links", () => {
    test("removes the link a skills update just created and keeps the skill", () => {
        const box = machine();
        const result = updateExtra(box, { SKILLS_LEAK: "code-review" });

        expect(result.exitCode, result.stderr).toBe(0);
        expect(present(path.join(box.claude, "code-review"))).toBe(false);
        expect(existsSync(path.join(box.agents, "code-review"))).toBe(true);
        expect(result.stdout).toContain(`removed ${box.claude}/code-review`);
        expect(result.stdout.indexOf("→ skills.sh globals")).toBeLessThan(
            result.stdout.indexOf("→ skills.sh Claude links"),
        );
        expect(result.stdout.indexOf("→ skills.sh Claude links")).toBeLessThan(
            result.stdout.indexOf("→ plannotator"),
        );
    });

    test("removes nothing when ~/.claude/skills resolves below the shared directory", () => {
        const box = machine();
        const tdd = skillFolder(box.agents, "tdd");
        skillFolder(box.agents, "code-review");
        const nested = path.join(tdd, "code-review");
        symlinkSync("../code-review", nested);
        mkdirSync(path.dirname(box.claude));
        symlinkSync(tdd, box.claude);
        const result = updateExtra(box);

        expect(result.exitCode, result.stderr).toBe(0);
        expect(present(nested), result.stdout).toBe(true);
    });

    test("removes relative and absolute links left by earlier updates", () => {
        const box = machine();
        const tdd = skillFolder(box.agents, "tdd");
        const relative = link(box, "tdd", "../../.agents/skills/tdd");
        const absolute = link(box, "triage", skillFolder(box.agents, "triage"));
        const result = updateExtra(box);

        expect(result.exitCode, result.stderr).toBe(0);
        expect(present(relative)).toBe(false);
        expect(present(absolute)).toBe(false);
        expect(readFileSync(path.join(tdd, "SKILL.md"), "utf8")).toBe("tdd");
        expect(existsSync(path.join(box.agents, "triage", "SKILL.md"))).toBe(true);
    });

    test.each([
        ["present", true],
        ["absent", false],
    ])("removes dangling links with ~/.agents/skills %s", (_label, agentsExist) => {
        const box = machine();
        if (agentsExist) mkdirSync(box.agents, { recursive: true });
        const links = [
            link(box, "tdd", "../../.agents/skills/tdd"),
            link(box, "triage", path.join(box.agents, "triage")),
        ];
        const result = updateExtra(box);

        expect(result.exitCode, result.stderr).toBe(0);
        // The stubbed update creates ~/.claude/skills only, never the shared directory.
        expect(existsSync(box.agents)).toBe(agentsExist);
        for (const file of links) expect(present(file), file).toBe(false);
    });

    test.each([
        ["present", true],
        ["absent", false],
    ])(
        "keeps a user's folder, file and foreign links with ~/.agents/skills %s",
        (_label, agentsExist) => {
            const box = machine();
            if (agentsExist) mkdirSync(box.agents, { recursive: true });
            const folder = skillFolder(box.claude, "tdd");
            const file = path.join(box.claude, "triage");
            writeFileSync(file, "mine");
            const elsewhere = skillFolder(path.join(box.root, "mine"), "research");
            const foreign = link(box, "research", elsewhere);
            const gone = link(box, "teach", "../../mine/skills/teach");
            const result = updateExtra(box);

            expect(result.exitCode, result.stderr).toBe(0);
            expect(readFileSync(path.join(folder, "SKILL.md"), "utf8")).toBe("tdd");
            expect(readFileSync(file, "utf8")).toBe("mine");
            expect(readlinkSync(foreign)).toBe(elsewhere);
            expect(present(gone)).toBe(true);
            for (const kept of [folder, file, foreign, gone]) {
                expect(result.stderr).toContain(`kept ${kept}`);
            }
        },
    );

    test.each([
        ["present", true],
        ["absent", false],
    ])(
        "removes links spelled with a trailing / or /. with ~/.agents/skills %s",
        (_label, agentsExist) => {
            const box = machine();
            const leaked = [
                ["tdd", "/"],
                ["teach", "//"],
                ["wizard", "/."],
                ["triage", "/.//"],
            ].map(([name, ending]) => {
                if (agentsExist) skillFolder(box.agents, name!);
                return link(box, name!, `../../.agents/skills/${name}${ending}`);
            });
            const kept = [
                link(box, "research", "../../mine/skills/research/.//"),
                link(box, "handoff", `${box.agents}/.`),
                link(box, "prototype", `${box.agents}//`),
            ];
            const result = updateExtra(box);

            expect(result.exitCode, result.stderr).toBe(0);
            for (const file of leaked) expect(present(file), file).toBe(false);
            for (const file of kept) {
                expect(present(file), file).toBe(true);
                expect(result.stderr).toContain(`kept ${file}`);
            }
        },
    );

    test.each([
        ["present", true],
        ["absent", false],
    ])("keeps links that end in .. with ~/.agents/skills %s", (_label, agentsExist) => {
        const box = machine();
        if (agentsExist) mkdirSync(box.agents, { recursive: true });
        const kept = [
            link(box, "tdd", `${box.agents}/..`),
            link(box, "teach", "../../.agents/skills/../."),
        ];
        const result = updateExtra(box);

        expect(result.exitCode, result.stderr).toBe(0);
        for (const file of kept) {
            expect(present(file), file).toBe(true);
            expect(result.stderr).toContain(`kept ${file}`);
        }
    });

    test("keeps a link whose .. follows a symlink with ~/.agents/skills absent", () => {
        const box = machine();
        mkdirSync(path.join(box.home, "x", "y"), { recursive: true });
        symlinkSync(path.join(box.home, "x", "y"), path.join(box.home, "b"));
        skillFolder(path.join(box.home, "x", ".agents", "skills"), "tdd");
        // Not path.join, which would collapse the .. before the link exists.
        const own = link(box, "tdd", `${box.home}/b/../.agents/skills/tdd`);
        const result = updateExtra(box);

        expect(result.exitCode, result.stderr).toBe(0);
        expect(present(own), result.stdout).toBe(true);
        expect(result.stderr).toContain(`kept ${own}`);
    });

    test("keeps a link whose .. follows a dangling symlink with ~/.agents/skills absent", () => {
        const box = machine();
        symlinkSync(path.join(box.home, "x", "y"), path.join(box.home, "b"));
        const own = link(box, "tdd", `${box.home}/b/../.agents/skills/tdd`);
        const result = updateExtra(box);

        expect(result.exitCode, result.stderr).toBe(0);
        expect(present(own), result.stdout).toBe(true);
        expect(result.stderr).toContain(`kept ${own}`);
    });

    test.each([true, false])(
        "keeps a link to a differently named shared folder (shared folder present: %p)",
        (present_) => {
            const box = machine();
            if (present_) skillFolder(box.agents, "my-research");
            const own = link(box, "research", "../../.agents/skills/my-research");
            const result = updateExtra(box);

            expect(result.exitCode, result.stderr).toBe(0);
            expect(present(own), result.stdout).toBe(true);
            expect(result.stderr).toContain(`kept ${own}`);
        },
    );

    test("keeps a skill meant for Claude Code and an unlisted one", () => {
        const box = machine();
        const meant = link(box, "tuicr", skillFolder(box.agents, "tuicr"));
        const unlisted = link(box, "my-skill", skillFolder(box.agents, "my-skill"));
        const result = updateExtra(box);

        expect(result.exitCode, result.stderr).toBe(0);
        expect(present(meant)).toBe(true);
        expect(present(unlisted)).toBe(true);
    });

    test("removes nothing when ~/.claude/skills is the shared directory", () => {
        const box = machine();
        skillFolder(box.agents, "tdd");
        symlinkSync("tdd", path.join(box.agents, "triage"));
        mkdirSync(path.dirname(box.claude));
        symlinkSync(box.agents, box.claude);
        const result = updateExtra(box);

        expect(result.exitCode, result.stderr).toBe(0);
        expect(existsSync(path.join(box.agents, "tdd", "SKILL.md"))).toBe(true);
        expect(present(path.join(box.agents, "triage"))).toBe(true);
    });

    test("succeeds without a ~/.claude/skills", () => {
        const box = machine();
        writeExecutable(path.join(box.bin, "skills-claude-unlink"), helper());
        const result = run([path.join(box.bin, "skills-claude-unlink")], { HOME: box.home });

        expect(result.exitCode, result.stderr).toBe(0);
    });

    test("names a ~/.claude/skills it cannot enter", () => {
        const box = machine();
        mkdirSync(box.claude, { recursive: true });
        chmodSync(box.claude, 0o600);
        let result: ReturnType<typeof updateExtra>;
        try {
            result = updateExtra(box);
        } finally {
            chmodSync(box.claude, 0o755);
        }

        expect(result.exitCode).not.toBe(0);
        expect(result.stderr).toContain("✗ skills.sh Claude links");
        expect(result.stderr).toContain(box.claude);
    });

    test("fails when a ~/.claude it cannot search hides the links", () => {
        const box = machine();
        const leaked = link(box, "tdd", skillFolder(box.agents, "tdd"));
        const command = path.join(box.bin, "skills-claude-unlink");
        writeExecutable(command, helper());
        chmodSync(path.dirname(box.claude), 0o000);
        let result: ReturnType<typeof run>;
        try {
            result = run([command], { HOME: box.home });
        } finally {
            chmodSync(path.dirname(box.claude), 0o755);
        }

        expect(result.exitCode, result.stderr).toBe(1);
        expect(result.stderr).toContain(`skills-claude-unlink: cannot enter ${box.claude}`);
        expect(present(leaked)).toBe(true);
    });

    test("reports a failed removal after trying the other names and running the other steps", () => {
        const box = machine();
        const stuck = link(box, "tdd", skillFolder(box.agents, "tdd"));
        const others = ["ask-matt", "writing-for-agents"].map((name) =>
            link(box, name, skillFolder(box.agents, name)),
        );
        writeExecutable(
            path.join(box.bin, "rm"),
            '#!/bin/sh\ncase "$*" in */.claude/skills/tdd) exit 1 ;; esac\nexec /bin/rm "$@"\n',
        );
        const result = updateExtra(box);

        expect(result.exitCode).not.toBe(0);
        expect(present(stuck)).toBe(true);
        for (const file of others) expect(present(file), file).toBe(false);
        expect(result.stderr).toContain("✗ skills.sh Claude links");
        expect(result.ran).toContain("tv");
        expect(result.ran).toContain("npm");
        expect(result.stdout).toContain("1 failed");
    });

    test("cleans up after a failed skills update", () => {
        const box = machine();
        const result = updateExtra(box, { SKILLS_LEAK: "code-review", FAIL_UPDATE: "1" });

        expect(result.exitCode).not.toBe(0);
        expect(result.stderr).toContain("✗ skills.sh globals");
        expect(result.stdout).toContain("✓ skills.sh Claude links");
        expect(present(path.join(box.claude, "code-review"))).toBe(false);
    });
});

// The names the installer's Group 9 gives to `skills add` without claude-code,
// on a machine with no skills yet.
function installedWithoutClaude(): string[] {
    const { root, home, bin } = machine();
    mkdirSync(path.join(home, ".claude", "skills"), { recursive: true });
    copyFileSync(npxStub, path.join(bin, "npx"));
    chmodSync(path.join(bin, "npx"), 0o755);
    const jq = Bun.which("jq");
    expect(jq, "jq on PATH").toBeTruthy();
    symlinkSync(jq!, path.join(bin, "jq"));
    const rendered = render("darwin");
    const from = rendered.indexOf("# Group 9: Agent skills");
    const to = rendered.indexOf("# Manual install instructions", from);
    expect(from).toBeGreaterThan(-1);
    expect(to).toBeGreaterThan(from);
    const script = path.join(root, "agent-skills.sh");
    writeFileSync(
        script,
        `${scriptHelpers()}
info() { :; }
warn() { :; }
error() { exit 1; }
confirm() { :; }
${rendered.slice(from, to)}`,
    );
    const state = path.join(root, "skills.json");
    const log = path.join(root, "npx.log");
    writeFileSync(state, "[]");
    const result = run(withoutHostState(["/bin/bash", script]), {
        PATH: `${bin}:/usr/bin:/bin`,
        HOME: home,
        NPX_LOG: log,
        SKILLS_STATE: state,
    });
    expect(result.exitCode, result.stderr).toBe(0);
    return readFileSync(log, "utf8")
        .split("\n")
        .filter((call) => call.startsWith("-y skills add "))
        .filter((call) => {
            const agents = call.split(" --agent ")[1];
            return agents !== undefined && !agents.split(" ").includes("claude-code");
        })
        .map((call) => (call.match(/ --rename (\S+)/) ?? call.match(/ --skill (\S+)/))![1]!)
        .sort();
}

// Renders the helper against an edited copy of the installer.
function helperNamesFor(edit: (installer: string) => string): string[] {
    const source = temporaryDirectory();
    mkdirSync(path.join(source, path.dirname(helperPath)), { recursive: true });
    copyFileSync(path.join(repositoryRoot, helperPath), path.join(source, helperPath));
    const installer = readFileSync(installerTemplate, "utf8");
    const edited = edit(installer);
    expect(edited).not.toBe(installer);
    writeFileSync(path.join(source, path.basename(installerTemplate)), edited);
    const result = run([
        "chezmoi",
        "execute-template",
        "--source",
        source,
        "--config",
        "/dev/null",
        "--config-format",
        "toml",
        "--file",
        path.join(source, helperPath),
    ]);
    expect(result.exitCode, result.stderr).toBe(0);
    return helperNames(result.stdout);
}

describe("the cleanup list comes from the installer", () => {
    const anchor = 'install_skill "mattpocock/skills" "tdd" "opencode junie"';

    test("names exactly the skills the installer adds without claude-code", () => {
        const names = helperNames(helper());

        expect(names).toContain("typesafe-ai");
        expect(names).toContain("code-review");
        expect(names).toEqual(installedWithoutClaude());
    });

    test("a line the template cannot match breaks that equality", () => {
        const names = helperNamesFor((installer) =>
            installer.replace(anchor, 'install_skill "mattpocock/skills" tdd "opencode junie"'),
        );

        expect(names).not.toContain("tdd");
        expect(names).not.toEqual(installedWithoutClaude());
    });

    test("follows an added line and uses the installed name of a renamed one", () => {
        const names = helperNamesFor((installer) =>
            installer.replace(
                anchor,
                [
                    anchor,
                    'install_skill "mattpocock/skills" "added" "opencode junie"',
                    'install_skill "some/skills" "original" "opencode" "renamed"',
                    'install_skill "some/skills" "everywhere" ""',
                ].join("\n"),
            ),
        );

        expect(names).toContain("added");
        expect(names).toContain("renamed");
        expect(names).not.toContain("original");
        expect(names).not.toContain("everywhere");
    });
});
