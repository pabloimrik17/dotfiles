import { afterEach, expect, setDefaultTimeout, test } from "bun:test";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import {
    cleanupTemporaryDirectories,
    nodeAlias,
    nodePin,
    nodeVersion,
    nvmGroup,
    readAlias,
    runSection,
    type Sandbox,
    toolchainSandbox,
} from "./support/toolchain-sandbox";

setDefaultTimeout(30_000);

afterEach(cleanupTemporaryDirectories);

// nvm v0.40.4 nvm_install_binary_extract: mkdir -p "${VERSION_PATH}" (2282) runs before
// mv ... || return 1 (2290), and nothing removes VERSION_PATH on failure.
async function stubNvmLeavingDirectory(sandbox: Sandbox) {
    await mkdir(sandbox.nvmDir, { recursive: true });
    await writeFile(
        path.join(sandbox.nvmDir, "nvm.sh"),
        `nvm() {
  printf 'nvm %s\\n' "$*" >> "$CALL_LOG"
  case "$1" in
    install) mkdir -p "$NVM_DIR/versions/node/v$2"; return 1 ;;
    alias) mkdir -p "$NVM_DIR/alias" && printf '%s\\n' "$3" > "$NVM_DIR/alias/$2" ;;
  esac
}\n`,
    );
}

test("a failed install that leaves the version directory leaves the alias unchanged", async () => {
    const sandbox = await toolchainSandbox();
    await stubNvmLeavingDirectory(sandbox);
    await nodeVersion(sandbox, "v24.18.0");
    await nodeAlias(sandbox, "24.18.0");
    const result = await runSection(sandbox, nvmGroup(), { CONFIRM_REPLY: "y" });
    expect(result.output).toContain(`ERROR: Failed to install Node ${nodePin}`);
    expect(await readAlias(sandbox)).toBe("24.18.0\n");
});

test("a failed install that leaves the version directory is retried on the next run", async () => {
    const sandbox = await toolchainSandbox();
    await stubNvmLeavingDirectory(sandbox);
    await nodeVersion(sandbox, "v24.18.0");
    await nodeAlias(sandbox, "24.18.0");
    await runSection(sandbox, nvmGroup(), { CONFIRM_REPLY: "y" });
    const second = await runSection(sandbox, nvmGroup(), { CONFIRM_REPLY: "y" });
    expect(second.output).not.toContain("INFO: NVM/Node: 3/3 installed");
    expect(second.calls.split(`nvm install ${nodePin}\n`)).toHaveLength(3);
    expect(await readAlias(sandbox)).toBe("24.18.0\n");
});
