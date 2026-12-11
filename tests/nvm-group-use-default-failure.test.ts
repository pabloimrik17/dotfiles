import { afterEach, expect, setDefaultTimeout, test } from "bun:test";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import {
    cleanupTemporaryDirectories,
    nodeAlias,
    nodePin,
    nodeVersion,
    nvmGroup,
    runSection,
    type Sandbox,
    toolchainSandbox,
} from "./support/toolchain-sandbox";

setDefaultTimeout(30_000);

afterEach(cleanupTemporaryDirectories);

// A stub nvm.sh whose alias step works and whose use step fails.
async function failingUseNvm(sandbox: Sandbox) {
    await mkdir(sandbox.nvmDir, { recursive: true });
    await writeFile(
        path.join(sandbox.nvmDir, "nvm.sh"),
        `nvm() {
    printf 'nvm %s\\n' "$*" >>"$CALL_LOG"
    case "$1" in
        alias) printf '%s\\n' "$3" >"$NVM_DIR/alias/default" ;;
        use) echo "N/A: version not installed" >&2; return 3 ;;
    esac
}
`,
    );
}

test("a failed nvm use default is reported when the group is satisfied", async () => {
    const sandbox = await toolchainSandbox();
    await failingUseNvm(sandbox);
    await nodeVersion(sandbox, `v${nodePin}`);
    await nodeAlias(sandbox, nodePin);
    const result = await runSection(sandbox, nvmGroup());
    expect(result.output).toContain("INFO: NVM/Node: 3/3 installed");
    expect(result.calls).toContain("nvm use default");
    expect(result.output).toMatch(/^ERROR: .*/m);
    expect(result.output).toContain("ERROR_COUNT=1");
});

test("a failed nvm use default is reported when nvm is not a command", async () => {
    const sandbox = await toolchainSandbox();
    await nodeVersion(sandbox, `v${nodePin}`);
    await nodeAlias(sandbox, nodePin);
    const result = await runSection(sandbox, nvmGroup());
    expect(result.output).toContain("INFO: NVM/Node: 3/3 installed");
    expect(result.stderr).toContain("nvm: command not found");
    expect(result.output).toMatch(/^ERROR: .*/m);
    expect(result.output).toContain("ERROR_COUNT=1");
});

test("a failed nvm use default is reported in the confirmed install branch", async () => {
    const sandbox = await toolchainSandbox();
    await failingUseNvm(sandbox);
    await nodeVersion(sandbox, `v${nodePin}`);
    await nodeAlias(sandbox, "24.18.0");
    const result = await runSection(sandbox, nvmGroup(), { CONFIRM_REPLY: "y" });
    expect(result.output).toContain("(1/3 pending)");
    expect(result.calls).toContain(`nvm alias default ${nodePin}`);
    expect(result.calls).toContain("nvm use default");
    expect(result.output).toMatch(/^ERROR: .*/m);
    expect(result.output).toContain("ERROR_COUNT=1");
});

test("a failed nvm install with no default alias logs exactly one error", async () => {
    const sandbox = await toolchainSandbox();
    await mkdir(sandbox.nvmDir, { recursive: true });
    await writeFile(
        path.join(sandbox.nvmDir, "nvm.sh"),
        `nvm() {
    printf 'nvm %s\\n' "$*" >>"$CALL_LOG"
    case "$1" in
        install) echo "install failed" >&2; return 1 ;;
        use) echo "N/A: no default alias" >&2; return 3 ;;
    esac
}
`,
    );
    const result = await runSection(sandbox, nvmGroup(), { CONFIRM_REPLY: "y" });
    expect(result.calls).toContain(`nvm install ${nodePin}`);
    expect(result.output).toContain(`ERROR: Failed to install Node ${nodePin}`);
    expect(result.output.match(/^ERROR: /gm)).toHaveLength(1);
    expect(result.output).toContain("ERROR_COUNT=1");
});
