import { afterEach, expect, setDefaultTimeout, test } from "bun:test";
import {
    chmod,
    copyFile,
    lstat,
    mkdir,
    mkdtemp,
    readdir,
    readFile,
    symlink,
    writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import {
    cleanupTemporaryDirectories,
    darwinSection,
    executable,
    groupSix,
    nodeAlias,
    nodePin,
    nodeVersion,
    nvmGroup,
    pnpmGroup,
    readAlias,
    render,
    repositoryRoot,
    run,
    type Sandbox,
    scriptHelpers,
    sectionRunner,
    temporaryDirectories,
    toolchainSandbox,
    withoutHostState,
} from "./support/toolchain-sandbox";
import { renderedMcpServers } from "./support/rendered-mcp-servers";

setDefaultTimeout(30_000);

afterEach(cleanupTemporaryDirectories);

test.each([
    ["darwin", "personal"],
    ["darwin", "work"],
    ["darwin", null],
    ["linux", "personal"],
] as const)("%s %p render passes bash -n", async (os, machineType) => {
    const root = await mkdtemp(path.join(tmpdir(), "install-script-render-"));
    temporaryDirectories.push(root);
    const script = path.join(root, "install.sh");
    await writeFile(script, render(os, "arm64", machineType));
    const result = run(["/bin/bash", "-n", script]);
    expect(result.exitCode, result.stderr).toBe(0);
});

// Runs the macOS Group 1 pre-scan and install loop with brew stubbed and only
// the CLI casks declared. An `op` on PATH stands in for 1Password's .pkg.
async function runGroupOne(options: {
    caskInstalled: boolean;
    opOnPath: boolean;
    packagesOnPath?: string[];
}) {
    const rendered = render("darwin");
    const start = rendered.indexOf("# Pre-scan: check which brew packages");
    const end = rendered.indexOf("# Group 1.25:");
    expect(start).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(start);
    const root = await mkdtemp(path.join(tmpdir(), "install-script-group-one-"));
    temporaryDirectories.push(root);
    const bin = path.join(root, "bin");
    const log = path.join(root, "brew.log");
    await mkdir(bin);
    const packages = options.packagesOnPath ?? [];
    for (const binary of [...(options.opOnPath ? ["op"] : []), ...packages]) {
        await writeFile(path.join(bin, binary), "#!/bin/sh\n");
        await chmod(path.join(bin, binary), 0o755);
    }
    const script = path.join(root, "group-one.sh");
    await writeFile(
        script,
        `ERRORS=0
BREW_PACKAGES=(${packages.join(" ")})
BREW_CLI_CASKS=(1password-cli)
BREW_HOLDS_ABSENT=()
info() { printf 'INFO: %s\\n' "$*"; }
error() { printf 'ERROR: %s\\n' "$*"; ERRORS=$((ERRORS + 1)); }
confirm() { printf 'CONFIRM: %s\\n' "$1"; }
pkg_bin() { echo "$1"; }
brew() {
    printf '%s\\n' "$*" >> "$BREW_LOG"
    case "$1 $2" in
        "list --cask") [ "$CASK_INSTALLED" = 1 ] ;;
        "install --cask") return 0 ;;
        *) return 2 ;;
    esac
}
${rendered.slice(start, end)}
printf 'ERROR_COUNT=%s\\n' "$ERRORS"
`,
    );
    const result = run(["/bin/bash", script], {
        PATH: `${bin}:/usr/bin:/bin`,
        BREW_LOG: log,
        CASK_INSTALLED: options.caskInstalled ? "1" : "0",
    });
    expect(result.exitCode, result.stderr).toBe(0);
    return {
        output: result.stdout,
        log: await readFile(log, "utf8").catch(() => ""),
    };
}

test("a CLI cask outside Homebrew is pending and installs with --cask", async () => {
    const result = await runGroupOne({ caskInstalled: false, opOnPath: true });
    expect(result.output).toContain("CONFIRM: Install brew packages (1/1 pending)?");
    expect(result.log).toContain("list --cask 1password-cli");
    expect(result.log).toContain("install --cask 1password-cli");
    expect(result.output).toContain("ERROR_COUNT=0");
});

test("an installed CLI cask is counted and not reinstalled", async () => {
    const result = await runGroupOne({ caskInstalled: true, opOnPath: false });
    expect(result.output).toContain("INFO: Brew packages: 1/1 installed");
    expect(result.output).not.toContain("CONFIRM:");
    expect(result.log).not.toContain("install");
});

test("a declared package already on PATH is counted installed and not reinstalled", async () => {
    const result = await runGroupOne({
        caskInstalled: true,
        opOnPath: false,
        packagesOnPath: ["chezmoi"],
    });
    expect(result.output).toContain("INFO: Brew packages: 2/2 installed");
    expect(result.output).not.toContain("CONFIRM:");
    expect(result.log).not.toContain("install");
});

test.each(["darwin", "linux"])(
    "%s op guidance names the macOS 27 Files & Folders permission",
    (os) => {
        const guidance = render(os).match(/^print_op_guidance\(\) \{[\s\S]*?^\}/m)?.[0];
        expect(guidance).toBeDefined();
        expect(guidance).toContain("macOS 27");
        expect(guidance).toContain("Privacy & Security → Files & Folders");
        expect(guidance).toContain("Data shared by 1Password");
    },
);

// Evaluates a rendered top-level array assignment (one line or several) in bash
// and returns its rows.
function renderedArray(rendered: string, name: string): string[] {
    const assignment = rendered.match(
        new RegExp(`^${name}=\\((?:.*\\)|\\n[\\s\\S]*?^\\))$`, "m"),
    )?.[0];
    expect(assignment, name).toBeDefined();
    const result = run(["/bin/bash", "-c", `${assignment}\nprintf '%s\\n' "\${${name}[@]}"`]);
    expect(result.exitCode, result.stderr).toBe(0);
    return result.stdout.split("\n").filter(Boolean);
}

const obsidianRow = "obsidian|Obsidian|Productivity|Knowledge base";

const openusageRow = "openusage|OpenUsage|AI|AI usage tracker";
const libreofficeRow = "libreoffice|LibreOffice|Productivity|Office suite";
const granolaRow = "granola|Granola|AI|AI meeting notes";

test.each([
    ["arm64", "personal", 23],
    ["amd64", "personal", 23],
    ["arm64", "work", 25],
    ["amd64", "work", 25],
    ["arm64", null, 23],
] as const)(
    "the %s %s core cask set has %i rows and includes obsidian",
    (arch, machineType, count) => {
        const core = renderedArray(render("darwin", arch, machineType), "ALL_CASKS").filter(
            (row) => row.split("|")[2] !== "Optional",
        );
        expect(core).toHaveLength(count);
        expect(core).toContain(obsidianRow);
        expect(core.indexOf(obsidianRow)).toBe(
            core.indexOf("adobe-acrobat-reader|Adobe Acrobat Reader|Productivity|PDF reader") + 1,
        );
        expect(core).toContain(openusageRow);
        expect(core.includes(libreofficeRow)).toBe(machineType === "work");
        expect(core.includes(granolaRow)).toBe(machineType === "work");
        if (machineType === "work") {
            expect(core.indexOf(granolaRow)).toBe(core.indexOf(libreofficeRow) + 1);
        }
    },
);

test.each([
    ["arm64", "personal"],
    ["arm64", "work"],
    ["arm64", null],
] as const)("the %s %p render pins no granola in BREW_VERSIONS", (arch, machineType) => {
    const names = renderedArray(render("darwin", arch, machineType), "BREW_VERSIONS").map(
        (row) => row.split("|")[0],
    );
    expect(names.join(" ")).not.toMatch(/granola/);
});

test.each([
    ["arm64", "personal"],
    ["amd64", "personal"],
    ["arm64", "work"],
    ["amd64", "work"],
    ["arm64", null],
] as const)(
    "the %s %p render declares no conductor and only Mela from the App Store",
    (arch, machineType) => {
        const rendered = render("darwin", arch, machineType);
        const casks = renderedArray(rendered, "ALL_CASKS").map((row) => row.split("|")[0]);
        expect(casks).not.toContain("conductor");
        expect(rendered).not.toMatch(/brew uninstall[^\n]*conductor/);
        expect(renderedArray(rendered, "MAS_APPS")).toEqual(["1568924476|Mela|Recipe manager"]);
    },
);

const sharedTaps = ["tarkah/tickrs", "achannarasappa/tap", "AlexsJones/llmfit", "schpet/tap"];
const workTaps = ["elva-labs/elva", "avivsinai/tap", "clawscli/tap"];
const sharedPackages = [
    "git",
    "git-delta",
    "starship",
    "eza",
    "bat",
    "zoxide",
    "atuin",
    "fzf",
    "ripgrep",
    "lazygit",
    "worktrunk",
    "terminal-notifier",
    "fd",
    "beads",
    "dolt",
    "gh",
    "tmux",
    "uv",
    "mise",
    "mas",
    "wget",
    "television",
    "tarkah/tickrs/tickrs",
    "achannarasappa/tap/ticker",
    "age",
    "chezmoi",
    "mole",
    "aoe",
    "glow",
    "mdfried",
    "AlexsJones/llmfit/llmfit",
    "tuicr",
    "schpet/tap/linear",
    "googleworkspace-cli",
];
const workPackages = [
    "act",
    "elva-labs/elva/awsesh",
    "avivsinai/tap/bitbucket-cli",
    "cocoapods",
    "commitizen",
    "mongosh",
    "watchman",
];
const workCliCasks = ["azure-cli", "clawscli/tap/claws", "zulu@17"];

test.each([
    ["personal", sharedTaps, sharedPackages, ["1password-cli"]],
    [null, sharedTaps, sharedPackages, ["1password-cli"]],
    [
        "work",
        [...sharedTaps, ...workTaps],
        [...sharedPackages, ...workPackages],
        ["1password-cli", ...workCliCasks],
    ],
] as const)(
    "the %p render declares its brew taps, packages and CLI casks",
    (machineType, taps, packages, cliCasks) => {
        const rendered = render("darwin", "arm64", machineType);
        expect(renderedArray(rendered, "BREW_TAPS")).toEqual([...taps]);
        expect(renderedArray(rendered, "BREW_PACKAGES")).toEqual([...packages]);
        expect(renderedArray(rendered, "BREW_CLI_CASKS")).toEqual([...cliCasks]);
    },
);

test("a config without a machine type renders the personal version rows", () => {
    expect(renderedArray(render("darwin", "arm64", null), "BREW_VERSIONS")).toEqual(
        renderedArray(render("darwin", "arm64", "personal"), "BREW_VERSIONS"),
    );
});

test("android-studio is a core Dev cask right after dbeaver-community", () => {
    const androidRow = "android-studio|Android Studio|Dev|Android IDE and SDK manager";
    const rendered = render("darwin");
    const casks = renderedArray(rendered, "ALL_CASKS");
    expect(casks.indexOf(androidRow)).toBe(
        casks.indexOf("dbeaver-community|DBeaver|Dev|Database GUI client") + 1,
    );
    for (const name of ["BREW_VERSIONS", "BREW_HOLDS"]) {
        const names = renderedArray(rendered, name).map((row) => row.split("|")[0]);
        expect(
            names.some((entry) => entry.split("/").pop() === "android-studio"),
            name,
        ).toBe(false);
    }
});

test.each([
    ["elva-labs/elva/awsesh", "awsesh"],
    ["avivsinai/tap/bitbucket-cli", "bkt"],
    ["cocoapods", "pod"],
    ["commitizen", "cz"],
    ["mongosh", "mongosh"],
    ["watchman", "watchman"],
    ["act", "act"],
])("pkg_bin maps %s to %s", (pkg, bin) => {
    const pkgBin = render("darwin", "arm64", "work").match(/^pkg_bin\(\) \{[\s\S]*?^\}/m)?.[0];
    expect(pkgBin).toBeDefined();
    const result = run(["/bin/bash", "-c", `${pkgBin}\npkg_bin "$1"`, "pkg_bin", pkg]);
    expect(result.exitCode, result.stderr).toBe(0);
    expect(result.stdout).toBe(`${bin}\n`);
});

test("the non-macOS instructions name none of the work entries", () => {
    const lines = render("linux", "amd64", "work").split("\n");
    const cliTools = lines.filter((line) => line.startsWith('info "  CLI tools:'));
    expect(cliTools.length).toBeGreaterThan(0);
    for (const line of cliTools) expect(line.split(/[:,"]\s*/)).not.toContain("act");
    const text = lines.join("\n");
    for (const entry of [
        "awsesh",
        "bitbucket-cli",
        "bkt",
        "cocoapods",
        "commitizen",
        "mongosh",
        "watchman",
        "azure-cli",
        "claws",
        "zulu@17",
        "twg",
    ]) {
        expect(text, entry).not.toContain(entry);
    }
});

test("obsidian carries no brew pin or version freeze", () => {
    const rendered = render("darwin");
    for (const name of ["BREW_VERSIONS", "BREW_HOLDS"]) {
        const names = renderedArray(rendered, name).map((row) => row.split("|")[0]);
        if (name === "BREW_VERSIONS") expect(names.length, name).toBeGreaterThan(0);
        expect(
            names.some((entry) => entry.split("/").pop() === "obsidian"),
            name,
        ).toBe(false);
    }
});

test("the Claude Code plugin array carries the plugins expo/skills publishes", () => {
    const rendered = render("darwin");
    const plugins = renderedArray(rendered, "CC_PLUGINS");
    const retired = renderedArray(rendered, "CC_PLUGINS_RETIRED");
    expect(plugins).toContain("expo@expo-plugins");
    expect(plugins).toContain("expo-experiments@expo-plugins");
    for (const stale of ["expo-app-design", "upgrading-expo", "expo-deployment"]) {
        expect(plugins).not.toContain(`${stale}@expo-plugins`);
        expect(retired).toContain(`${stale}@expo-plugins:expo@expo-plugins`);
    }
});

test("the Claude Code plugin arrays and the non-macOS fallback carry obsidian-skills", () => {
    const rendered = render("darwin");
    expect(renderedArray(rendered, "CC_MARKETPLACES")).toContain("obsidianmd/obsidian-skills");
    expect(renderedArray(rendered, "CC_PLUGINS")).toContain("obsidian@obsidian-skills");
    const fallback =
        'info "    - claude plugin marketplace add obsidianmd/obsidian-skills && claude plugin install obsidian@obsidian-skills"';
    expect(render("linux").split("\n")).toContain(fallback);
});

const shimRetirement = "# Group 6.3: corepack shim retirement";
const fallowGroup = "# Group 6.5: fallow";

function retirementSection(): string {
    const pnpmHome = render("darwin").match(/^PNPM_HOME=.*$/m)?.[0];
    expect(pnpmHome).toBeDefined();
    return `${pnpmHome}\n${darwinSection(shimRetirement, fallowGroup)}`;
}

const standalonePnpm = (sandbox: Sandbox) => path.join(sandbox.home, "Library/pnpm/bin/pnpm");

async function stubNvm(sandbox: Sandbox) {
    await mkdir(sandbox.nvmDir, { recursive: true });
    await writeFile(
        path.join(sandbox.nvmDir, "nvm.sh"),
        `nvm() {
  printf 'nvm %s\\n' "$*" >> "$CALL_LOG"
  case "$1" in
    install) [ "$NVM_INSTALL_FAILS" != 1 ] && mkdir -p "$NVM_DIR/versions/node/v$2" ;;
    alias) [ "$NVM_ALIAS_FAILS" != 1 ] && mkdir -p "$NVM_DIR/alias" && printf '%s\\n' "$3" > "$NVM_DIR/alias/$2" ;;
  esac
}\n`,
    );
}

async function stubPnpmInstaller(sandbox: Sandbox) {
    await executable(
        path.join(sandbox.bin, "curl"),
        `printf 'curl %s\\n' "$*" >> "$CALL_LOG"
while [ $# -gt 0 ]; do [ "$1" = -o ] && out="$2"; shift; done
echo 'echo installer' > "$out"
[ "$CURL_FAILS" != 1 ]`,
    );
    await executable(
        path.join(sandbox.bin, "sh"),
        `printf 'sh %s PNPM_VERSION=%s PNPM_HOME=%s PNPM_NO_MODIFY_PATH=%s\\n' "$*" "$PNPM_VERSION" "$PNPM_HOME" "$PNPM_NO_MODIFY_PATH" >> "$CALL_LOG"
printf 'ran %s\\n' "$(cat "$1")" >> "$CALL_LOG"
[ "$INSTALLER_FAILS" != 1 ] || exit 1
[ "$INSTALLER_LINKS_NOTHING" != 1 ] || exit 0
mkdir -p "$PNPM_HOME/bin"
printf '#!/bin/sh\\necho %s\\n' "$PNPM_VERSION" > "$PNPM_HOME/bin/pnpm"
chmod +x "$PNPM_HOME/bin/pnpm"`,
    );
}

const corepackShims = {
    pnpm: "../lib/node_modules/corepack/dist/pnpm.js",
    pnpx: "../lib/node_modules/corepack/dist/pnpx.js",
    yarn: "../lib/node_modules/corepack/dist/yarn.js",
    yarnpkg: "../lib/node_modules/corepack/dist/yarnpkg.js",
};

const nodeV24Links = {
    ...corepackShims,
    corepack: "../lib/node_modules/corepack/dist/corepack.js",
    npm: "../lib/node_modules/npm/bin/npm-cli.js",
    npx: "../lib/node_modules/npm/bin/npx-cli.js",
};

const present = (file: string) =>
    lstat(file).then(
        () => true,
        () => false,
    );

const runSection = sectionRunner((sandbox) => ({
    // An inherited PNPM_HOME must not decide where pnpm goes.
    PNPM_HOME: path.join(sandbox.root, "inherited-pnpm-home"),
    PNPM_VERSION: "",
    PNPM_NO_MODIFY_PATH: "",
}));

test("the NVM group counts NVM, the pinned version and the alias without corepack", async () => {
    expect(nvmGroup().toLowerCase()).not.toContain("corepack");
    expect(nvmGroup()).toContain(`NODE_VERSION="${nodePin}"`);
    const sandbox = await toolchainSandbox();
    await stubNvm(sandbox);
    await nodeVersion(sandbox, `v${nodePin}`, {});
    await nodeAlias(sandbox, `v${nodePin}`);
    const result = await runSection(sandbox, nvmGroup());
    expect(result.output).toContain("INFO: NVM/Node: 3/3 installed");
    expect(result.output).not.toContain("CONFIRM:");
    expect(result.calls).toBe("nvm use default\n");
    expect(result.output).toContain("ERROR_COUNT=0");
});

test("a fresh setup installs the pinned version and sets it as default", async () => {
    const sandbox = await toolchainSandbox();
    await stubNvm(sandbox);
    const result = await runSection(sandbox, nvmGroup(), { CONFIRM_REPLY: "y" });
    expect(result.output).toContain(
        `CONFIRM: Install NVM and Node ${nodePin} as default (2/3 pending)?`,
    );
    expect(result.calls).toBe(
        `nvm install ${nodePin}\nnvm alias default ${nodePin}\nnvm use default\n`,
    );
    expect(result.output).toContain("ERROR_COUNT=0");
});

test("another version installed: the pin is installed and set, the old one stays", async () => {
    const sandbox = await toolchainSandbox();
    await stubNvm(sandbox);
    const bin = await nodeVersion(sandbox, "v24.18.0", nodeV24Links);
    await nodeAlias(sandbox, "24.18.0");
    const result = await runSection(sandbox, nvmGroup(), { CONFIRM_REPLY: "y" });
    expect(result.output).toContain("(2/3 pending)");
    expect(result.calls).toContain(`nvm install ${nodePin}`);
    expect(await readAlias(sandbox)).toBe(`${nodePin}\n`);
    expect(await present(path.join(bin, "node"))).toBe(true);
    expect(result.output).toContain("ERROR_COUNT=0");
});

test("only the alias differs: the alias is set and nothing is installed", async () => {
    const sandbox = await toolchainSandbox();
    await stubNvm(sandbox);
    await nodeVersion(sandbox, `v${nodePin}`, {});
    await nodeAlias(sandbox, "lts/*");
    const result = await runSection(sandbox, nvmGroup(), { CONFIRM_REPLY: "y" });
    expect(result.output).toContain("(1/3 pending)");
    expect(result.calls).not.toContain("nvm install");
    expect(result.calls).toContain(`nvm alias default ${nodePin}`);
    expect(result.calls).toContain("nvm use default");
    expect(result.output).toContain("ERROR_COUNT=0");
});

test("a declined NVM/Node prompt changes nothing", async () => {
    const sandbox = await toolchainSandbox();
    await stubNvm(sandbox);
    const result = await runSection(sandbox, nvmGroup());
    expect(result.output).toContain("INFO: Skipping NVM/Node.");
    expect(result.calls).toBe("");
});

test("a failed NVM install logs an error and skips Node", async () => {
    const sandbox = await toolchainSandbox();
    await executable(path.join(sandbox.bin, "bash"), "exit 1");
    const result = await runSection(sandbox, nvmGroup(), { CONFIRM_REPLY: "y" });
    expect(result.output).toContain(
        `CONFIRM: Install NVM and Node ${nodePin} as default (3/3 pending)?`,
    );
    expect(result.output).toContain("ERROR: Failed to install NVM — skipping Node");
    expect(result.output).not.toContain("Installing Node");
    expect(result.output).toContain("ERROR_COUNT=1");
});

test("a failed Node install leaves the alias and shims are still retired", async () => {
    const sandbox = await toolchainSandbox();
    await stubNvm(sandbox);
    await executable(standalonePnpm(sandbox), "echo 12.23.0");
    const bin = await nodeVersion(sandbox, "v24.18.0", nodeV24Links);
    await nodeAlias(sandbox, "24.18.0");
    const result = await runSection(sandbox, darwinSection(groupSix, fallowGroup), {
        CONFIRM_REPLY: "y",
        NVM_INSTALL_FAILS: "1",
    });
    expect(result.calls).toContain(`nvm install ${nodePin}`);
    expect(result.calls).not.toContain("nvm alias");
    expect(await readAlias(sandbox)).toBe("24.18.0\n");
    expect(result.output).toContain(`ERROR: Failed to install Node ${nodePin}`);
    expect(result.output).toContain(`INFO: Retired corepack shim ${path.join(bin, "pnpm")}`);
    expect(await present(path.join(bin, "pnpm"))).toBe(false);
    expect(result.output).toContain("ERROR_COUNT=1");
});

test("a failed nvm alias default logs an error and keeps the old alias", async () => {
    const sandbox = await toolchainSandbox();
    await stubNvm(sandbox);
    await nodeAlias(sandbox, "24.18.0");
    const result = await runSection(sandbox, nvmGroup(), {
        CONFIRM_REPLY: "y",
        NVM_ALIAS_FAILS: "1",
    });
    expect(result.calls).toContain(`nvm alias default ${nodePin}`);
    expect(result.output).toContain(`ERROR: Failed to set Node ${nodePin} as default`);
    expect(await readAlias(sandbox)).toBe("24.18.0\n");
});

test.each([
    ["reports 3/3", true],
    ["is declined", false],
])("shims are retired when the NVM group %s", async (_, nodeInstalled) => {
    const sandbox = await toolchainSandbox();
    await stubNvm(sandbox);
    if (nodeInstalled) {
        await nodeVersion(sandbox, `v${nodePin}`, {});
        await nodeAlias(sandbox, nodePin);
    }
    await executable(standalonePnpm(sandbox), "echo 12.23.0");
    const bin = await nodeVersion(sandbox, "v24.18.0", nodeV24Links);
    const result = await runSection(sandbox, darwinSection(groupSix, fallowGroup));
    expect(result.output).toContain(
        nodeInstalled ? "INFO: NVM/Node: 3/3 installed" : "INFO: Skipping NVM/Node.",
    );
    for (const name of Object.keys(corepackShims)) {
        expect(await present(path.join(bin, name)), name).toBe(false);
    }
    expect(result.output).toContain("ERROR_COUNT=0");
});

// macOS mktemp ignores TMPDIR, so the installer is found through curl's -o argument.
function downloadedInstaller(calls: string): string {
    const file = calls.match(/^curl -fsSL https:\/\/get\.pnpm\.io\/install\.sh -o (\S+)$/m)?.[1];
    expect(file, calls).toBeDefined();
    temporaryDirectories.push(file!);
    return file!;
}

test.each([
    ["a stale PNPM_HOME is inherited", {}],
    ["no PNPM_HOME is inherited", { PNPM_HOME: null }],
])(
    "a clean pnpm install runs the downloaded installer pinned, without PATH edits, when %s",
    async (_, env) => {
        const sandbox = await toolchainSandbox();
        await stubPnpmInstaller(sandbox);
        const result = await runSection(sandbox, darwinSection(pnpmGroup, shimRetirement), {
            CONFIRM_REPLY: "y",
            ...env,
        });
        const installer = downloadedInstaller(result.calls);
        const pnpmHome = path.join(sandbox.home, "Library/pnpm");
        expect(result.calls).toContain(
            `sh ${installer} PNPM_VERSION=12.23.0 PNPM_HOME=${pnpmHome} PNPM_NO_MODIFY_PATH=1\nran echo installer\n`,
        );
        expect(result.output).toContain(
            "CONFIRM: Install pnpm 12.23.0 via its official standalone installer?",
        );
        expect(result.output).toContain("INFO: pnpm — ready (12.23.0)");
        expect(result.output).toContain("ERROR_COUNT=0");
        expect(await present(installer)).toBe(false);
        expect(await readdir(sandbox.home)).toEqual(["Library"]);
    },
);

test("a declined pnpm install downloads nothing", async () => {
    const sandbox = await toolchainSandbox();
    await stubPnpmInstaller(sandbox);
    const result = await runSection(sandbox, darwinSection(pnpmGroup, shimRetirement));
    expect(result.output).toContain("INFO: Skipping pnpm.");
    expect(result.calls).toBe("");
});

test("an installed standalone pnpm is reported with its version and not prompted", async () => {
    const sandbox = await toolchainSandbox();
    await stubPnpmInstaller(sandbox);
    await executable(standalonePnpm(sandbox), "echo 12.23.0");
    const result = await runSection(sandbox, darwinSection(pnpmGroup, shimRetirement), {
        CONFIRM_REPLY: "y",
    });
    expect(result.output).toContain("INFO: pnpm — already installed (12.23.0), skipping");
    expect(result.output).not.toContain("CONFIRM:");
    expect(result.calls).toBe("");
});

test("a corepack pnpm shim on PATH alone leaves pnpm pending", async () => {
    const sandbox = await toolchainSandbox();
    await stubPnpmInstaller(sandbox);
    await executable(path.join(sandbox.bin, "pnpm"), "echo 10.27.0");
    const result = await runSection(sandbox, darwinSection(pnpmGroup, shimRetirement));
    expect(result.output).toContain(
        "CONFIRM: Install pnpm 12.23.0 via its official standalone installer?",
    );
    expect(result.output).not.toContain("already installed");
});

test.each([
    [
        "download fails",
        { CURL_FAILS: "1" },
        "ERROR: Failed to download https://get.pnpm.io/install.sh",
    ],
    ["installer fails", { INSTALLER_FAILS: "1" }, "ERROR: Failed to run the pnpm installer"],
    [
        "installer links nothing",
        { INSTALLER_LINKS_NOTHING: "1" },
        "ERROR: pnpm installer completed but",
    ],
])("when the pnpm %s, an error is logged and no temp file is left", async (_, env, message) => {
    const sandbox = await toolchainSandbox();
    await stubPnpmInstaller(sandbox);
    const result = await runSection(sandbox, darwinSection(pnpmGroup, shimRetirement), {
        CONFIRM_REPLY: "y",
        ...env,
    });
    expect(result.output).toContain(message);
    expect(result.output).toContain("ERROR_COUNT=1");
    expect(await present(downloadedInstaller(result.calls))).toBe(false);
});

test("corepack shims are retired and logged; corepack, node, npm and npx stay", async () => {
    const sandbox = await toolchainSandbox();
    await executable(standalonePnpm(sandbox), "echo 12.23.0");
    const v24 = await nodeVersion(sandbox, "v24.18.0", nodeV24Links);
    const v26 = await nodeVersion(sandbox, "v26.13.1", {
        npm: "../lib/node_modules/npm/bin/npm-cli.js",
        npx: "../lib/node_modules/npm/bin/npx-cli.js",
    });
    const result = await runSection(sandbox, retirementSection());
    for (const name of Object.keys(corepackShims)) {
        expect(result.output).toContain(`INFO: Retired corepack shim ${path.join(v24, name)}\n`);
        expect(await present(path.join(v24, name)), name).toBe(false);
    }
    for (const file of [
        ...["corepack", "node", "npm", "npx"].map((name) => path.join(v24, name)),
        ...["node", "npm", "npx"].map((name) => path.join(v26, name)),
    ]) {
        expect(await present(file), file).toBe(true);
    }
    expect(result.output).toContain("ERROR_COUNT=0");
});

test("a pnpm that corepack did not create is left alone", async () => {
    const sandbox = await toolchainSandbox();
    await executable(standalonePnpm(sandbox), "echo 12.23.0");
    const linked = await nodeVersion(sandbox, "v24.18.0", {
        pnpm: "../lib/node_modules/pnpm/bin/pnpm.cjs",
    });
    const plain = await nodeVersion(sandbox, "v20.12.2", {});
    await executable(path.join(plain, "pnpm"), "echo 9.0.6");
    const result = await runSection(sandbox, retirementSection());
    expect(await present(path.join(linked, "pnpm"))).toBe(true);
    expect(await present(path.join(plain, "pnpm"))).toBe(true);
    expect(result.output).toBe("ERROR_COUNT=0\n");
});

test("without the standalone pnpm, no corepack shim is retired", async () => {
    const sandbox = await toolchainSandbox();
    const bin = await nodeVersion(sandbox, "v24.18.0", nodeV24Links);
    const result = await runSection(sandbox, retirementSection());
    for (const name of Object.keys(corepackShims)) {
        expect(await present(path.join(bin, name)), name).toBe(true);
    }
    expect(result.output).toBe("ERROR_COUNT=0\n");
});

test("without nvm Node versions, the shim retirement prints nothing", async () => {
    const sandbox = await toolchainSandbox();
    await executable(standalonePnpm(sandbox), "echo 12.23.0");
    const result = await runSection(sandbox, retirementSection());
    expect(result.output).toBe("ERROR_COUNT=0\n");
});

test("the non-macOS instructions name pnpm's official installer", async () => {
    const root = await mkdtemp(path.join(tmpdir(), "install-script-linux-"));
    temporaryDirectories.push(root);
    const redirect = "exec > /dev/tty 2>&1";
    const rendered = render("linux");
    expect(rendered).toContain(redirect);
    const script = path.join(root, "install.sh");
    // Without a TTY the redirect would end the script before it prints.
    await writeFile(script, rendered.replace(redirect, ""));
    const result = run(["/bin/bash", script]);
    expect(result.exitCode, result.stderr).toBe(0);
    expect(result.stdout).toContain(
        "- pnpm: curl -fsSL https://get.pnpm.io/install.sh | PNPM_HOME=~/Library/pnpm PNPM_NO_MODIFY_PATH=1 sh -",
    );
});

// Slices one group out of a rendered script, from its start marker up to the
// next marker.
function section(rendered: string, start: string, end: string): string {
    const from = rendered.indexOf(start);
    const to = rendered.indexOf(end, from);
    expect(from, start).toBeGreaterThan(-1);
    expect(to, end).toBeGreaterThan(from);
    return rendered.slice(from, to);
}

// Logging and confirmation stand-ins for the helpers the script defines at its top.
const shellHelpers = `ERRORS=0
info() { printf 'INFO: %s\\n' "$*"; }
warn() { printf 'WARN: %s\\n' "$*"; }
error() { printf 'ERROR: %s\\n' "$*"; ERRORS=$((ERRORS + 1)); }
confirm() { printf 'CONFIRM: %s\\n' "$1"; [ "$CONFIRMED" = 1 ]; }
`;

async function scratch(prefix: string) {
    const root = await mkdtemp(path.join(tmpdir(), prefix));
    temporaryDirectories.push(root);
    const bin = path.join(root, "bin");
    await mkdir(bin);
    return { root, bin };
}

async function writeExecutable(file: string, body: string) {
    await writeFile(file, body);
    await chmod(file, 0o755);
}

type Skill = {
    name: string;
    source: string;
    renamedFrom: string | null;
    agents: string[];
    status?: string;
};

const npxStub = path.join(repositoryRoot, "tests", "fixtures", "skills-npx-stub.sh");
const reviewAdd = "-y skills add coderabbitai/skills --skill coderabbit-review -g -y";
const autofixAdd = "-y skills add coderabbitai/skills --skill coderabbit-autofix -g -y";
const listSkills = "-y skills list -g --json";
const oldRemove = "-y skills remove code-review -g -y";
const autofixRemove = "-y skills remove autofix -g -y";
const mattAdd = "-y skills add mattpocock/skills --skill code-review -g -y --agent opencode junie";
const shadowWarning =
    "/.claude/skills/code-review exists and shadows Claude Code's built-in /code-review";
const heldBack =
    "code-review — skipped: a code-review from another source is still installed; Matt Pocock's would replace it";
const oldCodeRabbit: Skill = {
    name: "code-review",
    source: "coderabbitai/skills",
    renamedFrom: null,
    agents: ["Claude Code", "OpenCode", "Junie"],
};
const codeRabbitReview: Skill = { ...oldCodeRabbit, name: "coderabbit-review" };
const codeRabbitAutofix: Skill = { ...oldCodeRabbit, name: "coderabbit-autofix" };
const oldAutofix: Skill = { ...oldCodeRabbit, name: "autofix" };
const standalonePath = "skills/coderabbit-review/SKILL.md";
const mcpPath = "packaging/mcp/skills/code-review/SKILL.md";
const leftoverLink =
    "/.claude/skills/code-review is still there; Matt Pocock's would revive it and shadow the built-in /code-review";

const words = (names: string[] = []) => names.join(" ");

// A skills.sh lock that records each skill at its standalone path, or at the one in `paths`.
function skillsLock(skills: Skill[], paths: Record<string, string> = {}): string {
    const entries = skills.map(({ name, source }) => [
        name,
        { source, skillPath: paths[name] ?? `skills/${name}/SKILL.md` },
    ]);
    return JSON.stringify({ version: 3, skills: Object.fromEntries(entries) }, null, 2);
}

// Writes the lock, or none when it is null, where skills.sh looks for it.
async function seedLock(home: string, lock: string | null, stateHome?: string) {
    const file = stateHome
        ? path.join(stateHome, "skills", ".skill-lock.json")
        : path.join(home, ".agents", ".skill-lock.json");
    await mkdir(path.dirname(file), { recursive: true });
    if (lock !== null) await writeFile(file, lock);
    return file;
}

// What Group 9 and the npx stub run, without jq. Dropping it from `bin` is not
// enough: macOS has one in /usr/bin. `script` is absent from some Linux hosts.
const toolsWithoutJq = "bash cat dirname grep ln mkdir mv rm script sed wc".split(" ");

// Returns the PATH of the script.
async function agentSkillsPath(
    bin: string,
    jq: string,
    hideJq = false,
    hideNpx = false,
): Promise<string> {
    // macOS mktemp ignores TMPDIR; without this a file the script leaves behind goes unseen.
    await writeExecutable(
        path.join(bin, "mktemp"),
        '#!/bin/bash\nexec /usr/bin/mktemp "$TMPDIR/XXXXXX"\n',
    );
    if (!hideNpx) {
        await copyFile(npxStub, path.join(bin, "npx"));
        await chmod(path.join(bin, "npx"), 0o755);
    }
    if (!hideJq && !hideNpx) {
        await symlink(jq, path.join(bin, "jq"));
        return `${bin}:/usr/bin:/bin`;
    }
    for (const tool of toolsWithoutJq) {
        const found = Bun.which(tool, { PATH: "/usr/bin:/bin" });
        if (found) await symlink(found, path.join(bin, tool));
    }
    return bin;
}

function renderedInstaller(edit: (script: string) => string = (script) => script): string {
    return edit(render("darwin"));
}

// Runs the macOS Group 9 with skills.sh stubbed (tests/fixtures/skills-npx-stub.sh)
// against a temporary HOME, and on to the end of the script. `claudeLinks` seeds
// ~/.claude/skills links. `lock` is the skills.sh lock, null for none; with
// `stateLock`, XDG_STATE_HOME is set and holds that one too.
async function runAgentSkills(options: {
    skills: Skill[];
    lock?: string | null;
    stateLock?: string;
    hideJq?: boolean;
    hideNpx?: boolean;
    failAdds?: string[];
    missingUpstream?: string[];
    failRemoves?: string[];
    quietFailRemoves?: string[];
    linkFailRemoves?: string[];
    exitCode?: number;
    claudeLinks?: string[];
    danglingClaudeLink?: boolean;
    failListsFrom?: number;
    confirmed?: boolean;
    edit?: (script: string) => string;
}) {
    const { root, bin } = await scratch("install-script-skills-");
    const home = path.join(root, "home");
    const temporary = path.join(root, "tmp");
    await mkdir(temporary);
    await mkdir(path.join(home, ".claude", "skills"), { recursive: true });
    await mkdir(path.join(home, ".agents", "skills"), { recursive: true });
    for (const name of options.claudeLinks ?? []) {
        const folder = path.join(home, ".agents", "skills", name);
        await mkdir(folder);
        await symlink(folder, path.join(home, ".claude", "skills", name));
    }
    if (options.danglingClaudeLink) {
        await symlink(
            path.join(home, ".agents", "skills", "code-review"),
            path.join(home, ".claude", "skills", "code-review"),
        );
    }
    const jq = Bun.which("jq");
    expect(jq, "jq on PATH").toBeTruthy();
    const searchPath = await agentSkillsPath(bin, jq!, options.hideJq, options.hideNpx);
    const { lock = skillsLock(options.skills), stateLock } = options;
    let lockFile = await seedLock(home, lock);
    const stateHome = path.join(root, "state");
    if (stateLock !== undefined) lockFile = await seedLock(home, stateLock, stateHome);
    const state = path.join(root, "skills.json");
    const log = path.join(root, "npx.log");
    await writeFile(state, JSON.stringify(options.skills, null, 2));
    const script = path.join(root, "agent-skills.sh");
    const rendered = renderedInstaller(options.edit);
    expect(rendered).toContain("# Group 9: Agent skills");
    await writeFile(
        script,
        "set -o pipefail\n" +
            scriptHelpers() +
            shellHelpers +
            rendered.slice(rendered.indexOf("# Group 9: Agent skills")),
    );
    const stateVariable = stateLock === undefined ? [] : [`XDG_STATE_HOME=${stateHome}`];
    const result = run(withoutHostState([...stateVariable, "/bin/bash", script]), {
        PATH: searchPath,
        STUB_JQ: jq!,
        HOME: home,
        TMPDIR: temporary,
        NPX_LOG: log,
        SKILLS_STATE: state,
        FAIL_ADDS: words(options.failAdds),
        MISSING_UPSTREAM: words(options.missingUpstream),
        FAIL_REMOVES: words(options.failRemoves),
        QUIET_FAIL_REMOVES: words(options.quietFailRemoves),
        LINK_FAIL_REMOVES: words(options.linkFailRemoves),
        FAIL_LISTS_FROM: String(options.failListsFrom ?? ""),
        CONFIRMED: options.confirmed === false ? "0" : "1",
    });
    expect(result.exitCode, result.stdout + result.stderr).toBe(options.exitCode ?? 0);
    expect(await readdir(temporary)).toEqual([]);
    return {
        output: result.stdout,
        stderr: result.stderr,
        calls: (await readFile(log, "utf8").catch(() => "")).split("\n").filter(Boolean),
        skills: JSON.parse(await readFile(state, "utf8")) as Skill[],
        lock: await readFile(lockFile, "utf8").catch(() => null),
        claudeSkills: await readdir(path.join(home, ".claude", "skills")),
        claudeLink: await lstat(path.join(home, ".claude", "skills", "code-review")).then(
            () => true,
            () => false,
        ),
    };
}

test("both renders install the CodeRabbit skills by their upstream names only", () => {
    const installs = (os: string) =>
        render(os)
            .split("\n")
            .map((line) => line.trim())
            .filter((line) =>
                /^(install|add)_skill "coderabbitai|skills add coderabbitai/.test(line),
            );
    expect(installs("darwin")).toEqual([
        'add_skill "coderabbitai/skills" "coderabbit-review"',
        'install_skill "coderabbitai/skills" "coderabbit-review"',
        'install_skill "coderabbitai/skills" "coderabbit-autofix"',
    ]);
    expect(installs("linux")).toEqual([
        `info "    npx ${reviewAdd}"`,
        `info "    npx ${autofixAdd}"`,
    ]);
});

test("an old CodeRabbit code-review is removed once its replacement is in and Matt Pocock's follows in the same run", async () => {
    const result = await runAgentSkills({ skills: [oldCodeRabbit], claudeLinks: ["code-review"] });
    const order = [reviewAdd, oldRemove, mattAdd].map((call) => result.calls.indexOf(call));
    expect(
        order.every((index) => index > -1),
        result.calls.join("\n"),
    ).toBe(true);
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(result.skills.find((skill) => skill.name === "coderabbit-review")?.renamedFrom).toBe(
        null,
    );
    const codeReview = result.skills.find((skill) => skill.name === "code-review");
    expect(codeReview?.source).toBe("mattpocock/skills");
    expect(codeReview?.agents).not.toContain("Claude Code");
    expect(result.claudeLink).toBe(false);
    expect(result.output).not.toContain(shadowWarning);
});

test("a failed install of coderabbit-review keeps the old copy and holds back Matt Pocock's code-review", async () => {
    const result = await runAgentSkills({
        skills: [oldCodeRabbit],
        failAdds: ["coderabbit-review"],
        exitCode: 1,
        claudeLinks: ["code-review"],
    });
    expect(result.calls).toContain(reviewAdd);
    expect(result.calls).not.toContain(oldRemove);
    expect(result.calls).not.toContain(mattAdd);
    expect(result.output).toContain(`WARN:   ${heldBack}`);
    expect(result.skills).toContainEqual(oldCodeRabbit);
    expect(result.claudeLink).toBe(true);
    expect(result.output).toContain(shadowWarning);
});

test("a coderabbit-review whose files are missing is reinstalled before the old copy goes", async () => {
    const missing: Skill = { ...codeRabbitReview, status: "missing" };
    const result = await runAgentSkills({ skills: [oldCodeRabbit, missing] });
    const order = [reviewAdd, oldRemove].map((call) => result.calls.indexOf(call));
    expect(order[0]).toBeGreaterThan(-1);
    expect(order[1]).toBeGreaterThan(order[0]!);
});

test("a coderabbit-review that stays missing keeps the old copy", async () => {
    const missing: Skill = { ...codeRabbitReview, status: "missing" };
    const result = await runAgentSkills({
        skills: [oldCodeRabbit, missing],
        failAdds: ["coderabbit-review"],
        exitCode: 1,
    });
    expect(result.calls).toContain(reviewAdd);
    expect(result.calls).not.toContain(oldRemove);
    expect(result.skills).toContainEqual(oldCodeRabbit);
});

test("a coderabbit-review from another source keeps the old copy", async () => {
    const foreign: Skill = { ...codeRabbitReview, source: "someone/skills" };
    const result = await runAgentSkills({ skills: [oldCodeRabbit, foreign] });
    expect(result.calls).not.toContain(reviewAdd);
    expect(result.calls).not.toContain(oldRemove);
    expect(result.skills).toContainEqual(oldCodeRabbit);
});

const reviewPath = (lock: string | null) =>
    JSON.parse(lock!).skills["coderabbit-review"]?.skillPath as string | undefined;
const lockAt = (skillPath: string, skills = [codeRabbitReview]) =>
    skillsLock(skills, { "coderabbit-review": skillPath });

// A renamed install and one made from the MCP package by name look different in the list.
test.each([
    ["the MCP package, renamed", mcpPath, "code-review"],
    ["the MCP package, not renamed", mcpPath, null],
    ["the path before the upstream rename", "skills/code-review/SKILL.md", "code-review"],
])("a coderabbit-review from %s is replaced once", async (_label, skillPath, renamedFrom) => {
    const installed: Skill = { ...codeRabbitReview, renamedFrom };
    const first = await runAgentSkills({ skills: [installed], lock: lockAt(skillPath) });
    expect(first.calls).toContain(reviewAdd);
    expect(first.calls.some((call) => call.includes("skills remove"))).toBe(false);
    expect(reviewPath(first.lock)).toBe(standalonePath);

    const second = await runAgentSkills({ skills: first.skills, lock: first.lock });
    expect(second.calls.filter((call) => call.includes("coderabbitai/skills"))).toEqual([]);
    expect(second.output).toContain("INFO:   coderabbit-review — already installed, skipping");
});

test("every older CodeRabbit install is moved over in one run, before Matt Pocock's code-review", async () => {
    const skills = [oldCodeRabbit, codeRabbitReview, oldAutofix];
    const result = await runAgentSkills({
        skills,
        lock: lockAt(mcpPath, skills),
        claudeLinks: ["code-review", "autofix"],
    });
    const start = result.calls.indexOf(reviewAdd);
    expect(result.calls.slice(start, start + 6)).toEqual([
        reviewAdd,
        autofixAdd,
        listSkills,
        oldRemove,
        autofixRemove,
        listSkills,
    ]);
    expect(result.calls.indexOf(mattAdd)).toBeGreaterThan(start);
    const names = result.skills.map((skill) => skill.name);
    expect(names).toContain("coderabbit-autofix");
    expect(names).not.toContain("autofix");
    expect(result.claudeSkills).not.toContain("autofix");
});

test.each([
    ["fails", { failAdds: ["coderabbit-review"], exitCode: 1 }, "ERROR: Claude step failed"],
    ["is missing upstream", { missingUpstream: ["coderabbit-review"] }, "no longer exists in"],
])(
    "a replacement that %s keeps the installed coderabbit-review",
    async (_label, failure, report) => {
        const result = await runAgentSkills({
            skills: [codeRabbitReview],
            lock: lockAt(mcpPath),
            ...failure,
        });
        expect(result.calls).toContain(reviewAdd);
        expect(result.output).toContain(report);
        expect(result.calls.some((call) => call.includes("skills remove"))).toBe(false);
        expect(result.skills).toContainEqual(codeRabbitReview);
        expect(reviewPath(result.lock)).toBe(mcpPath);
    },
);

test("a coderabbit-review that the lock records from another source is not reinstalled", async () => {
    const foreign: Skill = { ...codeRabbitReview, source: "someone/skills" };
    const result = await runAgentSkills({ skills: [foreign], lock: lockAt(mcpPath, [foreign]) });
    expect(result.calls).not.toContain(reviewAdd);
    expect(result.output).not.toContain(unknownOrigin);
});

const unknownOrigin = "WARN:   coderabbit-review — cannot check which upstream path it came from";

test.each([
    ["no lock file", { lock: null }],
    ["an empty lock file", { lock: "" }],
    ["an invalid lock file", { lock: "{" }],
    ["no lock entry", { lock: skillsLock([]) }],
    [
        "a lock entry without a path",
        { lock: '{"skills":{"coderabbit-review":{"source":"coderabbitai/skills"}}}' },
    ],
    ["no jq", { lock: lockAt(mcpPath), hideJq: true }],
])("with %s a listed coderabbit-review is kept with a warning", async (_label, options) => {
    const result = await runAgentSkills({ skills: [codeRabbitReview], ...options });
    expect(result.output).toContain(unknownOrigin);
    expect(result.calls).not.toContain(reviewAdd);
    expect(result.skills).toContainEqual(codeRabbitReview);
});

test("the lock under XDG_STATE_HOME wins over the one in the home directory", async () => {
    const result = await runAgentSkills({
        skills: [codeRabbitReview],
        lock: lockAt(standalonePath),
        stateLock: lockAt(mcpPath),
    });
    expect(result.calls).toContain(reviewAdd);
    expect(reviewPath(result.lock)).toBe(standalonePath);
});

test.each([
    ["fails", { failAdds: ["coderabbit-autofix"], exitCode: 1 }],
    ["is missing upstream", { missingUpstream: ["coderabbit-autofix"] }],
])("an old autofix stays when coderabbit-autofix %s", async (_label, failure) => {
    const result = await runAgentSkills({ skills: [oldAutofix], ...failure });
    expect(result.calls).toContain(autofixAdd);
    expect(result.calls).not.toContain(autofixRemove);
    expect(result.skills).toContainEqual(oldAutofix);
});

test.each([
    [
        "an autofix from another source",
        { ...oldAutofix, source: "someone/skills" },
        codeRabbitAutofix,
    ],
    [
        "an old autofix beside a coderabbit-autofix from another source",
        oldAutofix,
        { ...codeRabbitAutofix, source: "someone/skills" },
    ],
])("%s is never removed", async (_label, autofix, replacement) => {
    const result = await runAgentSkills({ skills: [codeRabbitReview, autofix, replacement] });
    expect(result.calls).not.toContain(autofixRemove);
    expect(result.skills).toContainEqual(autofix);
});

const globalSkills = [
    ["vercel-labs/skills", "find-skills"],
    ["vercel-labs/agent-skills", "vercel-react-best-practices"],
    ["vercel-labs/agent-skills", "web-design-guidelines"],
    ["vercel-labs/agent-skills", "vercel-composition-patterns"],
    ["anthropics/skills", "frontend-design"],
    ["anthropics/skills", "skill-creator"],
    ["anthropics/skills", "pdf"],
    ["anthropics/skills", "pptx"],
    ["anthropics/skills", "docx"],
    ["anthropics/skills", "xlsx"],
];

test("a fresh machine installs each global skill with its own skills add", async () => {
    const result = await runAgentSkills({ skills: [] });
    expect(result.calls).toEqual(
        expect.arrayContaining(
            globalSkills.map(([repo, name]) => `-y skills add ${repo} --skill ${name} -g -y`),
        ),
    );
});

test("without npx the agent-skills group is skipped with a warning and the script goes on", async () => {
    const result = await runAgentSkills({ skills: [], hideNpx: true });
    expect(result.output).toContain(
        "WARN: npx is not available — skipping agent skills installation",
    );
    expect(result.output).not.toContain("ERROR:");
    expect(result.output).toContain("INFO: Installation complete!");
});

test("without jq the old CodeRabbit copies are kept with a warning each", async () => {
    const skills = [codeRabbitReview, codeRabbitAutofix, oldCodeRabbit, oldAutofix];
    const result = await runAgentSkills({ skills, hideJq: true });
    for (const name of ["code-review", "autofix"]) {
        expect(result.output).toContain(
            `WARN: jq is not available to check the source of ${name} — skipping removal of the old CodeRabbit copy`,
        );
    }
    expect(result.calls.some((call) => call.includes("skills remove"))).toBe(false);
});

test("a leftover dangling Claude Code link holds back Matt Pocock's code-review", async () => {
    const result = await runAgentSkills({ skills: [], danglingClaudeLink: true });
    expect(result.calls).not.toContain(mattAdd);
    expect(result.output).toContain(leftoverLink);
    expect(result.claudeLink).toBe(true);
    expect(result.output).toContain(shadowWarning);
});

test("a failed re-read of the skills list keeps the earlier list", async () => {
    const slidev: Skill = { ...codeRabbitReview, name: "slidev", source: "slidevjs/slidev" };
    const result = await runAgentSkills({
        skills: [codeRabbitReview, codeRabbitAutofix, slidev],
        failListsFrom: 2,
    });
    expect(result.output).toContain(
        "WARN: Could not re-read the installed global skills — keeping the earlier list",
    );
    expect(result.calls.some((call) => call.includes("--skill slidev"))).toBe(false);
});

test("a failed re-read of the skills list leaves the old autofix beside its replacement", async () => {
    const result = await runAgentSkills({ skills: [oldAutofix], failListsFrom: 2 });
    expect(result.calls).toContain(autofixAdd);
    expect(result.calls.some((call) => call.includes("skills remove"))).toBe(false);
    expect(result.skills).toContainEqual(oldAutofix);
    expect(result.skills.map((skill) => skill.name)).toContain("coderabbit-autofix");
    expect(result.output).toContain(
        "WARN: Could not re-read the installed global skills — keeping the earlier list",
    );
});

const missingSummary = "WARN: Skills that no longer exist upstream: ";
const lastAdd =
    "-y skills add typesafe-ai/skills --skill typesafe-ai -g -y --agent opencode junie codex";

test("a skill missing upstream is a warning repeated at the end and the script exits 0", async () => {
    const result = await runAgentSkills({ skills: [], missingUpstream: ["slidev"] });
    expect(result.output).toContain("WARN:   slidev — no longer exists in slidevjs/slidev");
    expect(result.output).toContain(`${missingSummary}slidevjs/slidev → slidev.`);
    expect(result.output.indexOf(missingSummary)).toBeGreaterThan(
        result.output.indexOf("=== Manual Installation Required ==="),
    );
    expect(result.output).not.toContain("ERROR:");
    expect(result.output).toContain("INFO: Installation complete!");
    expect(result.calls).toContain(lastAdd);
});

test("two skills missing upstream are both in the final summary", async () => {
    // greploop goes through the --agent form of the command, slidev does not.
    const result = await runAgentSkills({ skills: [], missingUpstream: ["slidev", "greploop"] });
    expect(result.output).toContain(
        `${missingSummary}slidevjs/slidev → slidev, greptileai/skills → greploop.`,
    );
});

test("the warning about a missing skill keeps the output of skills.sh", async () => {
    const result = await runAgentSkills({ skills: [], missingUpstream: ["pdf"] });
    expect(result.output + result.stderr).toContain("No matching skills found for: pdf");
});

test("a skill missing upstream stays out of the error count and is still named on exit 1", async () => {
    const result = await runAgentSkills({
        skills: [],
        missingUpstream: ["slidev"],
        failAdds: ["pdf"],
        exitCode: 1,
    });
    expect(result.output).toContain(`${missingSummary}slidevjs/slidev → slidev.`);
    expect(result.output).toContain("WARN: 1 error(s) occurred during installation.");
});

test("any other failed skill install is a counted error that shows its output", async () => {
    const result = await runAgentSkills({ skills: [], failAdds: ["pdf"], exitCode: 1 });
    expect(result.output).toContain("ERROR: Claude step failed: skill pdf (npx -y skills add");
    expect(result.stderr).toContain("SKILLS_GIT_CLONE_FAILED");
    expect(result.output).toContain("WARN: 1 error(s) occurred during installation.");
    expect(result.output).not.toContain(missingSummary);
    expect(result.calls).toContain(lastAdd);
});

test("a failed removal is a counted error even when it prints the missing-skill code", async () => {
    const result = await runAgentSkills({
        skills: [oldCodeRabbit],
        failRemoves: ["code-review"],
        exitCode: 1,
    });
    expect(result.calls).toContain(oldRemove);
    expect(result.stderr).toContain("SKILLS_NO_MATCHING_SKILLS");
    expect(result.output).toContain("WARN: 1 error(s) occurred during installation.");
    expect(result.output).not.toContain(missingSummary);
});

test.each([
    ["keeps the folder and the list entry", { quietFailRemoves: ["autofix"] }],
    ["leaves only the Claude Code link", { linkFailRemoves: ["autofix"] }],
])(
    "a failed removal of autofix that exits 0 and %s is a counted error",
    async (_label, failure) => {
        const result = await runAgentSkills({
            skills: [codeRabbitReview, codeRabbitAutofix, oldAutofix],
            claudeLinks: ["autofix"],
            ...failure,
            exitCode: 1,
        });
        expect(result.calls).toContain(autofixRemove);
        expect(result.output).toContain("WARN: 1 error(s) occurred during installation.");
    },
);

test("a failed removal that exits 1 and leaves the files is counted once", async () => {
    const result = await runAgentSkills({
        skills: [codeRabbitReview, codeRabbitAutofix, oldAutofix],
        claudeLinks: ["autofix"],
        failRemoves: ["autofix"],
        exitCode: 1,
    });
    expect(result.calls).toContain(autofixRemove);
    expect(result.output).toContain("WARN: 1 error(s) occurred during installation.");
});

test("with no skill missing upstream the final summary says nothing about it", async () => {
    const result = await runAgentSkills({ skills: [] });
    expect(result.output).toContain("INFO: Installation complete!");
    expect(result.output).not.toContain(missingSummary);
});

test("a code-review from another source is never removed", async () => {
    const foreign: Skill = { ...oldCodeRabbit, source: "someone/skills" };
    const result = await runAgentSkills({ skills: [foreign] });
    expect(result.calls).not.toContain(oldRemove);
    expect(result.calls).not.toContain(mattAdd);
    expect(result.output).toContain(heldBack);
    expect(result.skills).toContainEqual(foreign);
});

test("a renamed CodeRabbit skill holding code-review is never removed", async () => {
    const renamed: Skill = { ...oldCodeRabbit, renamedFrom: "autofix" };
    const result = await runAgentSkills({ skills: [renamed] });
    expect(result.calls).not.toContain(oldRemove);
    expect(result.skills).toContainEqual(renamed);
});

test("a renamed autofix from coderabbitai/skills is removed too", async () => {
    const renamed: Skill = { ...oldAutofix, renamedFrom: "coderabbit-autofix" };
    const result = await runAgentSkills({ skills: [renamed, codeRabbitAutofix] });
    expect(result.calls).toContain(autofixRemove);
    expect(result.skills.map((skill) => skill.name)).not.toContain("autofix");
});

test("a fresh machine removes nothing and installs both review skills", async () => {
    const result = await runAgentSkills({ skills: [] });
    expect(result.calls).toContain(reviewAdd);
    expect(result.calls).toContain(autofixAdd);
    expect(reviewPath(result.lock)).toBe(standalonePath);
    expect(result.calls).toContain(mattAdd);
    expect(result.calls.some((call) => call.includes("skills remove"))).toBe(false);
    expect(result.claudeLink).toBe(false);
    expect(result.output).not.toContain(unknownOrigin);
});

test("a machine already migrated changes nothing for the review skills", async () => {
    const result = await runAgentSkills({
        skills: [
            codeRabbitReview,
            codeRabbitAutofix,
            {
                name: "code-review",
                source: "mattpocock/skills",
                renamedFrom: null,
                agents: ["OpenCode", "Junie"],
            },
        ],
    });
    expect(result.calls).not.toContain(reviewAdd);
    expect(result.calls).not.toContain(autofixAdd);
    expect(result.calls).not.toContain(mattAdd);
    expect(result.calls.some((call) => call.includes("skills remove"))).toBe(false);
    expect(result.output).toContain("INFO:   coderabbit-review — already installed, skipping");
    expect(result.output).toContain("INFO:   code-review — already installed, skipping");
});

test.each([true, false])(
    "the agent-skills group warns about ~/.claude/skills/code-review when present (%p)",
    async (present) => {
        const result = await runAgentSkills({
            skills: [],
            claudeLinks: present ? ["code-review"] : [],
            confirmed: false,
        });
        expect(result.output).toContain("INFO: Skipping agent skills.");
        expect(result.output.includes(shadowWarning)).toBe(present);
    },
);

test("the non-macOS Matt Pocock command selects 24 skills, code-review included, for OpenCode and Junie only", () => {
    const line = render("linux")
        .split("\n")
        .find((entry) => entry.includes("skills add mattpocock/skills"));
    expect(line).toBeDefined();
    const skills = [...line!.matchAll(/--skill (\S+)/g)].map((match) => match[1]);
    expect(skills).toHaveLength(24);
    expect(skills).toContain("code-review");
    expect(line).toEndWith('-g -y --agent opencode junie"');
});

const officialCodeReview = "code-review@claude-plugins-official";

test("the official code-review plugin is listed as removed and no longer installed", () => {
    const rendered = render("darwin");
    expect(renderedArray(rendered, "CC_PLUGINS")).not.toContain(officialCodeReview);
    expect(renderedArray(rendered, "CC_PLUGINS_REMOVED")).toEqual([officialCodeReview]);
});

// Runs the macOS Group 8 with `claude` stubbed: every marketplace and managed
// plugin installed, plus `extraPlugins`.
async function runPluginGroup(options: {
    extraPlugins: string[];
    confirmed: boolean;
    failUninstall?: boolean;
}) {
    const rendered = render("darwin");
    const { root, bin } = await scratch("install-script-plugins-");
    const state = path.join(root, "plugins.txt");
    const marketplaces = path.join(root, "marketplaces.txt");
    const log = path.join(root, "claude.log");
    const installed = [...renderedArray(rendered, "CC_PLUGINS"), ...options.extraPlugins];
    await writeFile(state, `${installed.join("\n")}\n`);
    await writeFile(marketplaces, `${renderedArray(rendered, "CC_MARKETPLACES").join("\n")}\n`);
    await writeExecutable(
        path.join(bin, "claude"),
        `#!/bin/bash
printf '%s\\n' "$*" >> "$CLAUDE_LOG"
case "$1 $2" in
    "plugin marketplace") cat "$MARKETPLACES" ;;
    "plugin list") sed 's/.*/"&"/' "$PLUGIN_STATE" ;;
    "plugin install") echo "$3" >> "$PLUGIN_STATE" ;;
    "plugin uninstall") [ "$FAIL_UNINSTALL" = 1 ] && { echo SKILLS_NO_MATCHING_SKILLS; exit 1; }; grep -vxF "$3" "$PLUGIN_STATE" > "$PLUGIN_STATE.next"; mv "$PLUGIN_STATE.next" "$PLUGIN_STATE" ;;
esac
`,
    );
    const script = path.join(root, "plugins.sh");
    await writeFile(
        script,
        `${scriptHelpers()}${shellHelpers}${section(rendered, "# Group 8: Claude Code plugin dependencies", "# Group 8.5:")}
printf 'ERROR_COUNT=%s\\n' "$ERRORS"
`,
    );
    const result = run(["/bin/bash", script], {
        PATH: `${bin}:/usr/bin:/bin`,
        CLAUDE_LOG: log,
        PLUGIN_STATE: state,
        MARKETPLACES: marketplaces,
        FAIL_UNINSTALL: options.failUninstall ? "1" : "0",
        CONFIRMED: options.confirmed ? "1" : "0",
    });
    expect(result.exitCode, result.stderr).toBe(0);
    return {
        output: result.stdout,
        stderr: result.stderr,
        log: await readFile(log, "utf8"),
        plugins: (await readFile(state, "utf8")).split("\n").filter(Boolean),
        total: installed.length - options.extraPlugins.length,
    };
}

test("an installed official code-review plugin is uninstalled once the group is confirmed", async () => {
    const result = await runPluginGroup({ extraPlugins: [officialCodeReview], confirmed: true });
    expect(result.output).toContain("0 marketplaces + 0 plugins pending, 1 to retire)?");
    expect(result.log).toContain(`plugin uninstall ${officialCodeReview}`);
    expect(result.plugins).not.toContain(officialCodeReview);
});

test("a failed plugin step is a counted error even when it prints skills.sh's missing-skill code", async () => {
    const result = await runPluginGroup({
        extraPlugins: [officialCodeReview],
        confirmed: true,
        failUninstall: true,
    });
    expect(result.output).toContain("ERROR: Claude step failed: ");
    expect(result.output).toContain("ERROR_COUNT=1");
    expect(result.stderr).toContain("SKILLS_NO_MATCHING_SKILLS");
});

test("a declined plugin group keeps the official code-review plugin", async () => {
    const result = await runPluginGroup({ extraPlugins: [officialCodeReview], confirmed: false });
    expect(result.output).toContain("INFO: Skipping Claude Code plugin dependencies.");
    expect(result.log).not.toContain("uninstall");
    expect(result.plugins).toContain(officialCodeReview);
});

test("with no removed plugin installed the plugin group asks nothing", async () => {
    const result = await runPluginGroup({ extraPlugins: [], confirmed: true });
    expect(result.output).toContain(`INFO: CC plugins: ${result.total}/${result.total} installed`);
    expect(result.output).not.toContain("CONFIRM:");
});

// Runs the macOS Greptile group with node, npm and greptile stubbed as asked.
async function runGreptileGroup(options: {
    greptile?: boolean;
    node?: number;
    npmExit?: number;
    confirmed?: boolean;
}) {
    const { root, bin } = await scratch("install-script-greptile-");
    const log = path.join(root, "npm.log");
    if (options.greptile)
        await writeExecutable(path.join(bin, "greptile"), "#!/bin/sh\necho 3.8.0\n");
    if (options.node !== undefined) {
        await writeExecutable(
            path.join(bin, "node"),
            `#!/bin/sh\ncase "$1" in -p) echo ${options.node} ;; --version) echo v${options.node}.0.0 ;; esac\n`,
        );
        await writeExecutable(
            path.join(bin, "npm"),
            `#!/bin/sh\nprintf '%s\\n' "$*" >> "$NPM_LOG"\nexit ${options.npmExit ?? 0}\n`,
        );
    }
    const script = path.join(root, "greptile.sh");
    await writeFile(
        script,
        `${shellHelpers}${section(render("darwin"), "# Group 6.6: Greptile CLI", "# Group 6.7: agent-device")}
printf 'ERROR_COUNT=%s\\n' "$ERRORS"
`,
    );
    const head = Bun.which("head");
    expect(head, "head on PATH").toBeTruthy();
    await symlink(head!, path.join(bin, "head"));
    // Only the stubs: a host node or npm would run a real global install.
    const result = run(["/bin/bash", script], {
        PATH: bin,
        NPM_LOG: log,
        CONFIRMED: options.confirmed === false ? "0" : "1",
    });
    expect(result.exitCode, result.stderr).toBe(0);
    return { output: result.stdout, npm: await readFile(log, "utf8").catch(() => "") };
}

test("the Greptile group installs through npm on Node 22 or newer", async () => {
    const result = await runGreptileGroup({ node: 22 });
    expect(result.output).toContain("CONFIRM: Install the Greptile CLI globally via npm?");
    expect(result.npm).toBe("install -g greptile\n");
    expect(result.output).toContain("ERROR_COUNT=0");
});

test("the Greptile group skips an installed CLI", async () => {
    const result = await runGreptileGroup({ greptile: true, node: 24 });
    expect(result.output).toContain("INFO: greptile — already installed (3.8.0), skipping");
    expect(result.npm).toBe("");
});

test.each([
    [undefined, "WARN: node/npm is not available — skipping Greptile CLI install"],
    [20, "WARN: Greptile CLI needs Node 22 or newer (found v20.0.0) — skipping install"],
] as const)("the Greptile group skips with Node %p", async (node, message) => {
    const result = await runGreptileGroup({ node });
    expect(result.output).toContain(message);
    expect(result.output).not.toContain("CONFIRM:");
    expect(result.npm).toBe("");
});

test("a failed Greptile install is counted and the script continues", async () => {
    const result = await runGreptileGroup({ node: 24, npmExit: 1 });
    expect(result.output).toContain("ERROR: Failed to install greptile");
    expect(result.output).toContain("ERROR_COUNT=1");
});

test("a declined Greptile group installs nothing", async () => {
    const result = await runGreptileGroup({ node: 22, confirmed: false });
    expect(result.output).toContain("INFO: Skipping Greptile CLI.");
    expect(result.npm).toBe("");
});

test("Greptile's login and install lines are printed, and nothing pins or brews it", async () => {
    const darwin = render("darwin");
    expect(darwin.split("\n")).toContain(
        `info "  - Greptile CLI: sign in with 'greptile login', or set GREPTILE_API_KEY for non-interactive use; it updates itself with 'greptile update'"`,
    );
    expect(render("linux").split("\n")).toContain(
        `info "    - Greptile CLI: npm install -g greptile  (needs Node 22 or newer; updates itself with 'greptile update')"`,
    );
    for (const name of ["BREW_TAPS", "BREW_PACKAGES", "BREW_VERSIONS"]) {
        const rows = renderedArray(darwin, name);
        expect(rows.length, name).toBeGreaterThan(0);
        expect(
            rows.some((row) => /greptile/i.test(row)),
            name,
        ).toBe(false);
    }
    for (const file of ["renovate.json", "dot_zshrc.tmpl"]) {
        expect(await readFile(path.join(repositoryRoot, file), "utf8")).not.toMatch(/greptile/i);
    }
});

const twgGroup = "# Group 1.6: twg";
const twgInstaller = "https://teamwork-graph.atlassian.com/cli/install";

// Runs the macOS twg step of a work render with twg, curl and the installer's
// bash stubbed as asked.
async function runTwgGroup(options: {
    twg?: boolean;
    confirmed?: boolean;
    curlExit?: number;
    installerExit?: number;
}) {
    const { root, bin } = await scratch("install-script-twg-");
    const curlLog = path.join(root, "curl.log");
    const installerLog = path.join(root, "installer.log");
    if (options.twg) await writeExecutable(path.join(bin, "twg"), "#!/bin/sh\n");
    await writeExecutable(
        path.join(bin, "curl"),
        `#!/bin/sh\nprintf '%s\\n' "$*" >> "$CURL_LOG"\necho 'echo installer'\nexit ${options.curlExit ?? 0}\n`,
    );
    await writeExecutable(
        path.join(bin, "bash"),
        `#!/bin/sh\n/bin/cat >> "$INSTALLER_LOG"\nexit ${options.installerExit ?? 0}\n`,
    );
    const script = path.join(root, "twg.sh");
    // The real script sets pipefail, which is what lets a failed download count.
    await writeFile(
        script,
        `set -o pipefail
${shellHelpers}${section(render("darwin", "arm64", "work"), twgGroup, "# Television:")}
printf 'ERROR_COUNT=%s\\n' "$ERRORS"
`,
    );
    const result = run(["/bin/bash", script], {
        PATH: bin,
        CURL_LOG: curlLog,
        INSTALLER_LOG: installerLog,
        CONFIRMED: options.confirmed === false ? "0" : "1",
    });
    expect(result.exitCode, result.stderr).toBe(0);
    return {
        output: result.stdout,
        curl: await readFile(curlLog, "utf8").catch(() => ""),
        installer: await readFile(installerLog, "utf8").catch(() => ""),
    };
}

test("the twg step runs Atlassian's installer when twg is missing", async () => {
    const result = await runTwgGroup({});
    expect(result.output).toContain(
        "CONFIRM: Install twg (Atlassian Teamwork Graph CLI) with its official installer?",
    );
    expect(result.curl).toBe(`-fsSL --retry 2 ${twgInstaller}\n`);
    expect(result.installer).toBe("echo installer\n");
    expect(result.output).toContain("ERROR_COUNT=0");
});

test("the twg step skips a twg already on PATH", async () => {
    const result = await runTwgGroup({ twg: true });
    expect(result.output).toContain("INFO: twg — already installed, skipping");
    expect(result.output).not.toContain("CONFIRM:");
    expect(result.curl).toBe("");
});

test("a declined twg step downloads nothing", async () => {
    const result = await runTwgGroup({ confirmed: false });
    expect(result.output).toContain("INFO: Skipping twg.");
    expect(result.curl).toBe("");
    expect(result.installer).toBe("");
});

test.each([
    ["download", { curlExit: 22 }],
    ["installer", { installerExit: 1 }],
] as const)("a failed twg %s is counted and the script continues", async (_, failure) => {
    const result = await runTwgGroup(failure);
    expect(result.output).toContain("ERROR: Failed to install twg");
    expect(result.output).toContain("ERROR_COUNT=1");
});

test("the twg step renders only on work, after Group 1.5 puts ~/.local/bin on PATH", () => {
    const work = render("darwin", "arm64", "work");
    const pathExport = work.indexOf('export PATH="$OPENCODE_BIN_DIR:$HOME/.local/bin:$PATH"');
    expect(pathExport).toBeGreaterThan(-1);
    expect(work.indexOf(twgGroup)).toBeGreaterThan(pathExport);
    for (const machineType of ["personal", null]) {
        const rendered = render("darwin", "arm64", machineType);
        expect(rendered, String(machineType)).not.toContain(twgGroup);
        expect(rendered, String(machineType)).not.toContain(twgInstaller);
    }
});

test.each(["personal", "work"])("no brew entry in the %s render names twg", (machineType) => {
    const rendered = render("darwin", "arm64", machineType);
    for (const name of ["BREW_TAPS", "BREW_PACKAGES", "BREW_CLI_CASKS", "BREW_VERSIONS"]) {
        const rows = renderedArray(rendered, name);
        expect(rows.length, name).toBeGreaterThan(0);
        expect(
            rows.some((row) => /twg|teamwork-graph/.test(row)),
            name,
        ).toBe(false);
    }
});

// Runs the Catppuccin tmux plugin step against a temporary HOME. git rewrites the
// GitHub URL to a local repository with tags v2.3.0 and v2.3.2, or to a missing
// path when the repository is unreachable.
async function catppuccinFixture() {
    const { root } = await scratch("install-script-catppuccin-");
    const origin = path.join(root, "origin");
    const home = path.join(root, "home");
    await mkdir(origin);
    await mkdir(home);
    const git = (...args: string[]) => {
        const result = run([
            "git",
            "-C",
            origin,
            "-c",
            "user.name=t",
            "-c",
            "user.email=t@t",
            ...args,
        ]);
        expect(result.exitCode, result.stderr).toBe(0);
    };
    git("init", "-q");
    for (const tag of ["v2.3.0", "v2.3.2"]) {
        git("commit", "-q", "--allow-empty", "-m", tag);
        git("tag", tag);
    }
    const plugin = path.join(home, ".config", "tmux", "plugins", "catppuccin", "tmux");
    const env = (reachable: boolean) => ({
        HOME: home,
        GIT_CONFIG_COUNT: "1",
        GIT_CONFIG_KEY_0: `url.file://${reachable ? origin : path.join(root, "missing")}.insteadOf`,
        GIT_CONFIG_VALUE_0: "https://github.com/catppuccin/tmux.git",
    });
    const script = path.join(root, "catppuccin.sh");
    await writeFile(
        script,
        `${shellHelpers}${section(render("darwin"), "# tmux plugin: Catppuccin", "# Group: gh CLI extensions")}`,
    );
    const step = (reachable = true) => {
        const result = run(["/bin/bash", script], env(reachable));
        expect(result.exitCode, result.stderr).toBe(0);
        return result.stdout;
    };
    const checkout = (tag: string) => {
        const result = run(
            [
                "git",
                "clone",
                "-q",
                "--depth",
                "1",
                "--branch",
                tag,
                "https://github.com/catppuccin/tmux.git",
                plugin,
            ],
            env(true),
        );
        expect(result.exitCode, result.stderr).toBe(0);
    };
    const describe = () => run(["git", "-C", plugin, "describe", "--tags"]).stdout.trim();
    return { plugin, step, checkout, describe };
}

test("a fresh install clones the pinned Catppuccin tag shallowly", async () => {
    const fixture = await catppuccinFixture();
    const output = fixture.step();
    expect(output).toContain("INFO:   tmux Catppuccin plugin installed successfully");
    expect(fixture.describe()).toBe("v2.3.2");
    expect(
        run(["git", "-C", fixture.plugin, "rev-parse", "--is-shallow-repository"]).stdout.trim(),
    ).toBe("true");
});

test("a checkout already at the pinned tag fetches nothing", async () => {
    const fixture = await catppuccinFixture();
    fixture.checkout("v2.3.2");
    const output = fixture.step(false);
    expect(output).toContain("INFO:   tmux Catppuccin plugin — already at v2.3.2, skipping");
    expect(output).not.toContain("WARN:");
});

test("an older Catppuccin checkout moves to the pinned tag", async () => {
    const fixture = await catppuccinFixture();
    fixture.checkout("v2.3.0");
    const output = fixture.step();
    expect(output).toContain("INFO:   tmux Catppuccin plugin moved to v2.3.2");
    expect(fixture.describe()).toBe("v2.3.2");
});

test("a Catppuccin checkout that cannot fetch the tag is left alone with a warning", async () => {
    const fixture = await catppuccinFixture();
    fixture.checkout("v2.3.0");
    const output = fixture.step(false);
    expect(output).toContain(`WARN: Could not move ${fixture.plugin} to v2.3.2; left as it is`);
    expect(fixture.describe()).toBe("v2.3.0");
});

const granolaEntry = "granola:https://mcp.granola.ai/mcp";

test.each([
    ["personal", 17],
    [null, 17],
    ["work", 18],
] as const)("the %s render registers %i Claude Code MCP servers", (machineType, count) => {
    const rendered = render("darwin", "arm64", machineType);
    const servers = renderedMcpServers(rendered);
    expect(servers).toHaveLength(count);
    expect(servers.includes(granolaEntry)).toBe(machineType === "work");
});

test("the raw MCP array literals hold no template directive", async () => {
    const source = await readFile(
        path.join(repositoryRoot, "run_onchange_install-packages.sh.tmpl"),
        "utf8",
    );
    for (const name of ["MCP_STDIO_SERVERS", "MCP_HTTP_SERVERS"]) {
        const literal = source.match(new RegExp(`^${name}=\\(\\n[\\s\\S]*?^\\)$`, "m"))?.[0];
        expect(literal, name).toBeDefined();
        expect(literal).not.toContain("{{");
    }
});

test("the MCP group holds one template guard, the work-machine one around the granola append", async () => {
    const source = await readFile(
        path.join(repositoryRoot, "run_onchange_install-packages.sh.tmpl"),
        "utf8",
    );
    const group = source.match(/^MCP_STDIO_SERVERS=\([\s\S]*?^if ! command -v claude/m)?.[0];
    expect(group).toBeDefined();
    expect(group?.match(/\{\{-?\s*if\b/g)).toHaveLength(1);
    expect(group).toMatch(
        /\{\{-? if eq \(get \. "machineType" \| default ""\) "work" \}\}\nMCP_HTTP_SERVERS\+=\("granola:[^\n]*"\)\n\{\{-? end \}\}/,
    );
});

test("only Claude Code registers granola", async () => {
    expect(
        renderedArray(render("darwin", "arm64", "work"), "CODEX_HTTP_MCP_SERVERS").join("\n"),
    ).not.toMatch(/granola/i);
    for (const file of ["dot_config/opencode/opencode.jsonc", "dot_junie/mcp/modify_mcp.json.tmpl"])
        expect(await readFile(path.join(repositoryRoot, file), "utf8")).not.toMatch(/granola/i);
});

test.each([
    ["personal", false],
    [null, false],
    ["work", true],
] as const)("the %s render prints the Granola manual line: %p", (machineType, present) => {
    const line = render("darwin", "arm64", machineType)
        .split("\n")
        .find((line) => line.includes("- Granola MCP"));
    expect(line !== undefined).toBe(present);
    if (line === undefined) return;
    for (const text of [
        "Claude Code only",
        "/mcp",
        "'granola'",
        "training",
        "consent",
        "calendar",
        "approves",
    ])
        expect(line).toContain(text);
});

test("without jq an installed skill is found in a long skills list", async () => {
    const filler = Array.from({ length: 600 }, (_, i): Skill => ({
        ...codeRabbitReview,
        name: `filler-${i}`,
        source: "someone/skills",
    }));
    const slidev: Skill = { ...codeRabbitReview, name: "slidev", source: "slidevjs/slidev" };
    const skills = [oldAutofix, slidev, ...filler];
    const result = await runAgentSkills({ skills, hideJq: true });
    expect(result.calls.filter((call) => call.includes("--skill slidev"))).toEqual([]);
});

test("without jq a long skills list still warns that the old autofix stays", async () => {
    const filler = Array.from({ length: 600 }, (_, i): Skill => ({
        ...codeRabbitReview,
        name: `filler-${i}`,
        source: "someone/skills",
    }));
    const result = await runAgentSkills({ skills: [oldAutofix, ...filler], hideJq: true });
    expect(result.output).toContain("jq is not available to check the source of autofix");
});

test("a renamed line is added with --rename under its installed name", async () => {
    const line = 'install_skill "vercel-labs/skills" "find-skills"';
    const renamed = 'install_skill "some/skills" "original" "opencode" "renamed"';
    const result = await runAgentSkills({
        skills: [],
        edit: (script) => script.replace(line, `${line}\n${renamed}`),
    });
    expect(result.calls.filter((call) => call.includes("some/skills"))).toEqual([
        "-y skills add some/skills --skill original --rename renamed -g -y --agent opencode",
    ]);
});
