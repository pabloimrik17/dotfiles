import { afterEach, expect, setDefaultTimeout, test } from "bun:test";
import { existsSync } from "node:fs";
import { copyFile, mkdir } from "node:fs/promises";
import { homedir } from "node:os";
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

// Real nvm.sh decides whether sourcing keeps an inherited Node; CI runners have none.
const hasRealNvm = existsSync(path.join(homedir(), ".nvm/nvm.sh"));

setDefaultTimeout(30_000);

afterEach(cleanupTemporaryDirectories);

// The nvm installed on this machine (v0.39.7); its nvm_auto and nvm use match v0.40.4.
async function realNvm(sandbox: Sandbox) {
    await mkdir(sandbox.nvmDir, { recursive: true });
    await copyFile(path.join(homedir(), ".nvm/nvm.sh"), path.join(sandbox.nvmDir, "nvm.sh"));
}

const fullPath = (sandbox: Sandbox, ...first: string[]) =>
    [...first, sandbox.bin, sandbox.tools, "/usr/bin", "/bin"].join(":");

test.skipIf(!hasRealNvm)(
    "with pin and alias satisfied, the groups that follow get nvm's default Node",
    async () => {
        const sandbox = await toolchainSandbox();
        await realNvm(sandbox);
        const inherited = await nodeVersion(sandbox, "v24.18.0");
        await nodeVersion(sandbox, `v${nodePin}`);
        await nodeAlias(sandbox, nodePin);
        const result = await runSection(
            sandbox,
            `${nvmGroup()}\nprintf 'ACTIVE=%s\\n' "$(node --version)"\n`,
            {
                PATH: fullPath(sandbox, inherited),
            },
        );
        expect(result.output).toContain("INFO: NVM/Node: 3/3 installed");
        expect(result.output).toContain(`ACTIVE=v${nodePin}`);
    },
);

test.skipIf(!hasRealNvm)(
    "f3 control: the confirmed branch's nvm use default does switch to the pin",
    async () => {
        const sandbox = await toolchainSandbox();
        await realNvm(sandbox);
        const inherited = await nodeVersion(sandbox, "v24.18.0");
        await nodeVersion(sandbox, `v${nodePin}`);
        await nodeAlias(sandbox, "24.18.0");
        const result = await runSection(
            sandbox,
            `${nvmGroup()}\nprintf 'ACTIVE=%s\\n' "$(node --version)"\n`,
            {
                PATH: fullPath(sandbox, inherited),
                CONFIRM_REPLY: "y",
            },
        );
        expect(result.output).toContain("(1/3 pending)");
        expect(result.output).toContain(`ACTIVE=v${nodePin}`);
    },
);
