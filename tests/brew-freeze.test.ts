import { expect, test } from "bun:test";
import {
    existsSync,
    mkdirSync,
    mkdtempSync,
    readFileSync,
    rmSync,
    statSync,
    writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { renderTemplate } from "./support/render-template";

const templatePath = path.resolve(import.meta.dir, "../run_onchange_install-packages.sh.tmpl");
const template = readFileSync(templatePath, "utf8");

function render(machineType: string): string {
    return renderTemplate(templatePath, {
        machineType,
        chezmoi: { os: "darwin", arch: "amd64", destDir: "/home/test" },
    });
}

function arrayTokens(source: string, name: string): string[] {
    const match = source.match(new RegExp(`^${name}=\\(([^)]*)\\)`, "m"));
    if (!match) throw new Error(`Missing ${name} array`);
    return (match[1].match(/"[^"]+"|\S+/g) ?? []).map((token) => token.replace(/^"|"$/g, ""));
}

// Work-only packages and their rows render only for work, so each render must
// hold its own invariant.
test.each(["personal", "work"])(
    "%s render: every frozen brew package has exactly one sorted version row",
    (machineType) => {
        const rendered = render(machineType);
        const frozen = [
            ...arrayTokens(rendered, "BREW_PACKAGES"),
            ...arrayTokens(rendered, "ZSH_PLUGIN_FORMULAE"),
            ...arrayTokens(rendered, "BREW_CLI_CASKS"),
            ...arrayTokens(rendered, "FONT_CASKS").map((spec) => spec.split(":")[0]),
        ];
        const rows = arrayTokens(rendered, "BREW_VERSIONS").map((row) => row.split("|"));
        const versionNames = rows.map(([name]) => name);
        for (const [name, version] of rows) {
            expect(name).toBeTruthy();
            expect(version).toBeTruthy();
        }
        expect(versionNames).toEqual(
            [...versionNames].sort((a, b) =>
                a.toLowerCase() < b.toLowerCase() ? -1 : a.toLowerCase() > b.toLowerCase() ? 1 : 0,
            ),
        );
        expect([...versionNames].sort()).toEqual([...frozen].sort());
    },
);

test.each(["personal", "work"])(
    "%s render: chezmoi is frozen with exactly one row, right after beads",
    (machineType) => {
        const rendered = render(machineType);
        expect(arrayTokens(rendered, "BREW_PACKAGES")).toContain("chezmoi");
        const rows = arrayTokens(rendered, "BREW_VERSIONS");
        const names = rows.map((row) => row.split("|")[0]);
        expect(rows.filter((row) => row.startsWith("chezmoi|"))).toEqual(["chezmoi|2.74.2"]);
        expect(names.indexOf("chezmoi")).toBe(names.indexOf("beads") + 1);
    },
);

test.each(["personal", "work"])(
    "%s render: mise is frozen with exactly one row, right after mdfried",
    (machineType) => {
        const rendered = render(machineType);
        expect(arrayTokens(rendered, "BREW_PACKAGES")).toContain("mise");
        const rows = arrayTokens(rendered, "BREW_VERSIONS");
        const names = rows.map((row) => row.split("|")[0]);
        expect(names.filter((name) => name === "mise")).toHaveLength(1);
        expect(names.indexOf("mise")).toBe(names.indexOf("mdfried") + 1);
    },
);

// Pins packages installed in the same pass: Group 3 installs the last frozen ones.
test("the freeze pass runs after Group 3 and before Group 4", () => {
    const groupThree = template.indexOf("# Group 3:");
    const call = template.search(/^apply_brew_freeze$/m);
    const groupFour = template.indexOf("# Group 4:");
    expect(groupThree).toBeGreaterThan(-1);
    expect(call).toBeGreaterThan(groupThree);
    expect(groupFour).toBeGreaterThan(call);
});

const helper = template.match(
    /# BEGIN BREW_FREEZE_HELPERS\n([\s\S]*?)# END BREW_FREEZE_HELPERS/,
)?.[1];
const recordWriter = template.match(/^write_brew_record\(\) \{[\s\S]*?^\}/m)?.[0];
if (!helper || !recordWriter) throw new Error("Missing brew freeze helpers");

type Fixture = {
    packages?: string[];
    plugins?: string[];
    cliCasks?: string[];
    fonts?: string[];
    versions?: string[];
    holds?: string[];
    installed?: string[];
    pinned?: string[];
    record?: string[];
    holdRecord?: string[];
    recordUnwritable?: boolean;
    failUnpin?: string;
};

function shellQuote(value: string): string {
    return `'${value.replaceAll("'", `'\\''`)}'`;
}

function shellArray(values: string[]): string {
    return `(${values.map(shellQuote).join(" ")})`;
}

function harnessSource(fixture: Fixture): string {
    return `ERRORS=0
BREW_PACKAGES=${shellArray(fixture.packages ?? ["git"])}
ZSH_PLUGIN_FORMULAE=${shellArray(fixture.plugins ?? [])}
BREW_CLI_CASKS=${shellArray(fixture.cliCasks ?? [])}
FONT_CASKS=${shellArray(fixture.fonts ?? [])}
BREW_VERSIONS=${shellArray(fixture.versions ?? ["git|2.55.0"])}
BREW_HOLDS=${shellArray(fixture.holds ?? [])}
BREW_FREEZES_STATE="\${XDG_STATE_HOME:-$HOME/.local/state}/dotfiles/brew-freezes"
BREW_HOLDS_STATE="\${XDG_STATE_HOME:-$HOME/.local/state}/dotfiles/brew-holds"
info() { printf 'INFO: %s\\n' "$*"; }
warn() { printf 'WARNING: %s\\n' "$*"; }
error() { printf 'ERROR: %s\\n' "$*"; ERRORS=$((ERRORS + 1)); }
brew() {
    printf '%s\\n' "$*" >> "$BREW_LOG"
    local command="$1" kind name version temporary
    shift
    case "$command" in
        list)
            if [ "$1" = '--pinned' ]; then cat "$BREW_PINNED"; return 0; fi
            kind="${"${1#--}"}"
            name="$2"
            awk -F '|' -v kind="$kind" -v name="$name" '$1 == kind && ($2 == name || $4 == name) { found = 1 } END { exit !found }' "$BREW_INSTALLED"
            ;;
        pin)
            kind="${"${1#--}"}"
            name="$2"
            version="$(awk -F '|' -v kind="$kind" -v name="$name" '$1 == kind && $2 == name { print $3; exit }' "$BREW_INSTALLED")"
            [ -n "$version" ] || return 1
            printf '%s %s\\n' "$name" "$version" >> "$BREW_PINNED"
            ;;
        unpin)
            kind="${"${1#--}"}"
            name="$2"
            [ "$name" != "$FAIL_UNPIN" ] || return 1
            temporary="$BREW_PINNED.tmp"
            awk -v name="$name" '$1 != name' "$BREW_PINNED" > "$temporary"
            mv "$temporary" "$BREW_PINNED"
            ;;
        *) return 2 ;;
    esac
}
${recordWriter}
${helper}
apply_brew_freeze
printf 'ERROR_COUNT=%s\\n' "$ERRORS"
`;
}

function writeRecords(recordDirectory: string, fixture: Fixture): void {
    mkdirSync(recordDirectory, { recursive: true });
    const recordFile = path.join(recordDirectory, "brew-freezes");
    if (fixture.record) writeFileSync(recordFile, fixture.record.join("\n") + "\n");
    if (fixture.holdRecord) {
        writeFileSync(
            path.join(recordDirectory, "brew-holds"),
            fixture.holdRecord.join("\n") + "\n",
        );
    }
    // A directory at the record path makes the redirect fail.
    if (fixture.recordUnwritable) mkdirSync(recordFile);
}

function runFreeze(fixture: Fixture = {}) {
    const directory = mkdtempSync(path.join(tmpdir(), "brew-freeze-test-"));
    try {
        const installedFile = path.join(directory, "installed");
        const pinnedFile = path.join(directory, "pinned");
        const logFile = path.join(directory, "brew.log");
        const stateDirectory = path.join(directory, "state");
        const recordFile = path.join(stateDirectory, "dotfiles", "brew-freezes");
        const harnessFile = path.join(directory, "harness.sh");
        writeFileSync(
            installedFile,
            (fixture.installed ?? ["formula|git|2.55.0|git"]).join("\n") + "\n",
        );
        writeFileSync(pinnedFile, (fixture.pinned ?? []).join("\n") + "\n");
        writeRecords(path.dirname(recordFile), fixture);
        writeFileSync(harnessFile, harnessSource(fixture));
        const result = Bun.spawnSync(["/bin/bash", harnessFile], {
            env: {
                ...process.env,
                BREW_INSTALLED: installedFile,
                BREW_PINNED: pinnedFile,
                BREW_LOG: logFile,
                XDG_STATE_HOME: stateDirectory,
                FAIL_UNPIN: fixture.failUnpin ?? "",
            },
            stdout: "pipe",
            stderr: "pipe",
        });
        return {
            exitCode: result.exitCode,
            output: result.stdout.toString() + result.stderr.toString(),
            log: existsSync(logFile) ? readFileSync(logFile, "utf8") : "",
            pinned: readFileSync(pinnedFile, "utf8").trim().split("\n").filter(Boolean),
            record:
                existsSync(recordFile) && statSync(recordFile).isFile()
                    ? readFileSync(recordFile, "utf8").trim().split("\n").filter(Boolean)
                    : [],
        };
    } finally {
        rmSync(directory, { recursive: true, force: true });
    }
}

test("installed formula is pinned and recorded", () => {
    const result = runFreeze();
    expect(result.exitCode, result.output).toBe(0);
    expect(result.log).toContain("pin --formula git");
    expect(result.pinned).toEqual(["git 2.55.0"]);
    expect(result.record).toEqual(["formula git"]);
    expect(result.output).toContain("ERROR_COUNT=0");
});

test("an installed, unpinned chezmoi is pinned and recorded", () => {
    const result = runFreeze({
        packages: ["chezmoi"],
        versions: ["chezmoi|2.74.2"],
        installed: ["formula|chezmoi|2.74.2|chezmoi"],
    });
    expect(result.exitCode, result.output).toBe(0);
    expect(result.log).toContain("pin --formula chezmoi");
    expect(result.pinned).toEqual(["chezmoi 2.74.2"]);
    expect(result.record).toEqual(["formula chezmoi"]);
    expect(result.output).toContain("ERROR_COUNT=0");
});

test("an installed, unpinned mise is pinned and recorded", () => {
    const result = runFreeze({
        packages: ["mise"],
        versions: ["mise|2026.12.5"],
        installed: ["formula|mise|2026.12.5|mise"],
    });
    expect(result.exitCode, result.output).toBe(0);
    expect(result.log).toContain("pin --formula mise");
    expect(result.pinned).toEqual(["mise 2026.12.5"]);
    expect(result.record).toEqual(["formula mise"]);
    expect(result.output).toContain("ERROR_COUNT=0");
});

test("a fresh host's newer chezmoi is pinned as installed, with drift and no downgrade", () => {
    const result = runFreeze({
        packages: ["chezmoi"],
        versions: ["chezmoi|2.74.2"],
        installed: ["formula|chezmoi|2.75.0|chezmoi"],
    });
    expect(result.exitCode, result.output).toBe(0);
    expect(result.pinned).toEqual(["chezmoi 2.75.0"]);
    expect(result.output).toContain("WARNING: chezmoi: declared 2.74.2, pinned 2.75.0");
    expect(result.output).toContain("ERROR_COUNT=0");
    expect(result.log).not.toMatch(/^(install|upgrade|uninstall) /m);
});

test("installed CLI and font casks are pinned and recorded as casks", () => {
    const result = runFreeze({
        packages: [],
        cliCasks: ["1password-cli"],
        fonts: ["font-hack-nerd-font:HackNerdFont"],
        versions: ["1password-cli|2.41.0", "font-hack-nerd-font|3.5.1"],
        installed: [
            "cask|1password-cli|2.41.0|1password-cli",
            "cask|font-hack-nerd-font|3.5.1|font-hack-nerd-font",
        ],
    });
    expect(result.exitCode, result.output).toBe(0);
    expect(result.log).toContain("pin --cask 1password-cli");
    expect(result.log).toContain("pin --cask font-hack-nerd-font");
    expect(result.record).toEqual(["cask 1password-cli", "cask font-hack-nerd-font"]);
    expect(result.output).toContain("ERROR_COUNT=0");
});

test("unwritable record is an error and pins nothing", () => {
    const result = runFreeze({ recordUnwritable: true });
    expect(result.output).toContain("ERROR: Failed to write freeze record");
    expect(result.output).toContain("ERROR_COUNT=1");
    expect(result.log).not.toContain("pin --formula git");
    expect(result.pinned).toEqual([]);
});

test("declined and absent formula has no pin or warning", () => {
    const result = runFreeze({ installed: [] });
    expect(result.log).not.toContain("pin --formula");
    expect(result.record).toEqual([]);
    expect(result.output).not.toContain("WARNING:");
    expect(result.output).toContain("ERROR_COUNT=0");
});

test("recorded pin is a silent no-op on rerun", () => {
    const result = runFreeze({
        pinned: ["git 2.55.0"],
        record: ["formula git"],
    });
    expect(result.log).not.toContain("pin --formula git");
    expect(result.output).not.toContain("WARNING:");
    expect(result.record).toEqual(["formula git"]);
});

test("GUI cask and dependency are outside the frozen set", () => {
    const result = runFreeze({
        installed: [
            "formula|git|2.55.0|git",
            "formula|openssl@3|3.6.4|openssl@3",
            "cask|ghostty|1.0.0|ghostty",
        ],
    });
    expect(result.log).not.toContain("pin --cask ghostty");
    expect(result.log).not.toContain("pin --formula openssl@3");
    expect(result.record).toEqual(["formula git"]);
});

test("a held package is compared but not recorded by freeze", () => {
    const result = runFreeze({
        holds: ["git|reason|exit condition"],
        pinned: ["git 2.55.0"],
    });
    expect(result.log).not.toContain("pin --formula git");
    expect(result.record).toEqual([]);
    expect(result.output).not.toContain("WARNING:");
});

test("a new hold's freeze entry stays until the hold record lists it", () => {
    const fixture = {
        holds: ["git|reason|exit condition"],
        pinned: ["git 2.55.0"],
        record: ["formula git"],
    };
    expect(runFreeze(fixture).record).toEqual(["formula git"]);
    expect(runFreeze({ ...fixture, holdRecord: ["git"] }).record).toEqual([]);
});

test("missing version row reports error but still pins", () => {
    const result = runFreeze({ versions: [] });
    expect(result.output).toContain("ERROR: Frozen package has no version row: git");
    expect(result.log).toContain("pin --formula git");
    expect(result.record).toEqual(["formula git"]);
});

test("orphan version row reports an error", () => {
    const result = runFreeze({
        versions: ["git|2.55.0", "ghost|1.0"],
    });
    expect(result.output).toContain("ERROR: Version row has no frozen package: ghost");
    expect(result.log).not.toContain("pin --formula ghost");
});

test("different formula source is pinned with switch warning", () => {
    const result = runFreeze({
        packages: ["AlexsJones/llmfit/llmfit"],
        versions: ["AlexsJones/llmfit/llmfit|1.1.15"],
        installed: ["formula|llmfit|1.1.15|homebrew/core/llmfit"],
    });
    expect(result.log).toContain("pin --formula llmfit");
    expect(result.output).toContain("AlexsJones/llmfit/llmfit is declared from a different source");
    expect(result.output).toContain(
        "brew unpin llmfit && brew uninstall llmfit && brew install AlexsJones/llmfit/llmfit",
    );
    expect(result.record).toEqual(["formula AlexsJones/llmfit/llmfit"]);
});

test("hand-pinned source mismatch still shows the switch command", () => {
    const result = runFreeze({
        packages: ["AlexsJones/llmfit/llmfit"],
        versions: ["AlexsJones/llmfit/llmfit|1.1.15"],
        installed: ["formula|llmfit|1.1.15|homebrew/core/llmfit"],
        pinned: ["llmfit 1.1.15"],
    });
    expect(result.log).not.toContain("pin --formula llmfit");
    expect(result.output).toContain("brew unpin llmfit && brew uninstall llmfit");
    expect(result.record).toEqual([]);
});

test("recorded source mismatch is silent on rerun", () => {
    const result = runFreeze({
        packages: ["AlexsJones/llmfit/llmfit"],
        versions: ["AlexsJones/llmfit/llmfit|1.1.15"],
        installed: ["formula|llmfit|1.1.15|homebrew/core/llmfit"],
        pinned: ["llmfit 1.1.15"],
        record: ["formula AlexsJones/llmfit/llmfit"],
    });
    expect(result.output).not.toContain("WARNING:");
    expect(result.log).not.toContain("pin --formula llmfit");
    expect(result.record).toEqual(["formula AlexsJones/llmfit/llmfit"]);
});

test("version drift warns without changing installs or error count", () => {
    const result = runFreeze({
        installed: ["formula|git|2.56.0|git"],
        pinned: ["git 2.56.0"],
    });
    expect(result.output).toContain("WARNING: git: declared 2.55.0, pinned 2.56.0");
    expect(result.output).toContain("ERROR_COUNT=0");
    expect(result.log).not.toMatch(/^(install|upgrade|uninstall) /m);
    expect(result.pinned).toEqual(["git 2.56.0"]);
});

test("revision suffix is version drift", () => {
    const result = runFreeze({
        versions: ["git|1.18.2"],
        installed: ["formula|git|1.18.2_1|git"],
        pinned: ["git 1.18.2_1"],
    });
    expect(result.output).toContain("declared 1.18.2, pinned 1.18.2_1");
});

test("forgotten version bump warns on the next run", () => {
    const result = runFreeze({
        installed: ["formula|git|2.56.0|git"],
        pinned: ["git 2.56.0"],
        record: ["formula git"],
    });
    expect(result.output).toContain("declared 2.55.0, pinned 2.56.0");
    expect(result.log).not.toContain("pin --formula git");
});

test("removed formula and cask release their recorded pins", () => {
    const result = runFreeze({
        installed: ["formula|git|2.55.0|git", "formula|old|1.0|old", "cask|old-font|2.0|old-font"],
        pinned: ["old 1.0", "old-font 2.0"],
        record: ["formula old", "cask old-font"],
    });
    expect(result.log).toContain("unpin --formula old");
    expect(result.log).toContain("unpin --cask old-font");
    expect(result.record).toEqual(["formula git"]);
    expect(result.pinned).toEqual(["git 2.55.0"]);
});

test("hand pin survives package removal", () => {
    const result = runFreeze({
        installed: ["formula|git|2.55.0|git", "formula|old|1.0|old"],
        pinned: ["old 1.0"],
    });
    expect(result.log).not.toContain("unpin --formula old");
    expect(result.pinned).toContain("old 1.0");
});

test("uninstalled recorded package is dropped without unpin", () => {
    const result = runFreeze({ record: ["formula old"] });
    expect(result.log).not.toContain("unpin --formula old");
    expect(result.record).toEqual(["formula git"]);
});

test("manually removed pin is dropped from the record", () => {
    const result = runFreeze({
        installed: ["formula|git|2.55.0|git", "formula|old|1.0|old"],
        record: ["formula old"],
    });
    expect(result.log).not.toContain("unpin --formula old");
    expect(result.record).toEqual(["formula git"]);
});

test("failed release remains recorded for retry", () => {
    const result = runFreeze({
        installed: ["formula|git|2.55.0|git", "formula|old|1.0|old"],
        pinned: ["old 1.0"],
        record: ["formula old"],
        failUnpin: "old",
    });
    expect(result.output).toContain("ERROR: Failed to release freeze on old");
    expect(result.record).toContain("formula old");
});
