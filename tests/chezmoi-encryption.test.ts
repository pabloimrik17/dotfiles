import { describe, expect, test } from "bun:test";
import path from "node:path";

const repositoryRoot = path.resolve(import.meta.dir, "..");
const chezmoiConfigTemplate = path.join(repositoryRoot, ".chezmoi.toml.tmpl");

const armorBegin = "-----BEGIN AGE ENCRYPTED FILE-----";
const armorEnd = "-----END AGE ENCRYPTED FILE-----";
const postQuantumStanza = "mlkem768x25519";

function run(command: string[]): { exitCode: number; stdout: string; stderr: string } {
    const result = Bun.spawnSync(command, {
        cwd: repositoryRoot,
        stdin: "ignore",
        stdout: "pipe",
        stderr: "pipe",
    });
    return {
        exitCode: result.exitCode,
        stdout: result.stdout.toString(),
        stderr: result.stderr.toString(),
    };
}

// Reads the header from the bytes, so the test needs no age binary on the host.
function recipientStanzaTypes(armored: string): string[] {
    const lines = armored.trimEnd().split("\n");
    expect(lines[0]).toBe(armorBegin);
    expect(lines.at(-1)).toBe(armorEnd);
    const decoded = Buffer.from(lines.slice(1, -1).join(""), "base64").toString("latin1");
    const macLine = decoded.indexOf("\n--- ");
    expect(macLine).toBeGreaterThan(0);
    const header = decoded.slice(0, macLine).split("\n");
    expect(header[0]).toBe("age-encryption.org/v1");
    return header.filter((line) => line.startsWith("-> ")).map((line) => line.split(" ")[1] ?? "");
}

function armor(header: string): string {
    const payload = Buffer.from(`${header}\n--- bWFj\n`, "latin1").toString("base64");
    const body = payload.match(/.{1,64}/g)?.join("\n") ?? "";
    return `${armorBegin}\n${body}\n${armorEnd}\n`;
}

function renderInit(): string {
    const result = run([
        "chezmoi",
        "execute-template",
        "--config",
        "/dev/null",
        "--config-format",
        "toml",
        "--init",
        "--promptString",
        "Your full name=Test User,Your email address=test@example.com",
        "--promptChoice",
        "Machine type (required)=personal",
        "--file",
        chezmoiConfigTemplate,
    ]);
    expect(result.exitCode, result.stderr).toBe(0);
    return result.stdout;
}

const encryptedFiles = run(["git", "ls-files"])
    .stdout.split("\n")
    .filter((file) => /^encrypted_.*\.age$/.test(path.basename(file)));

describe("encrypted files", () => {
    test("the repository tracks encrypted files", () => {
        expect(encryptedFiles.length).toBeGreaterThan(0);
    });

    test.each(encryptedFiles)("%s is armored and has only post-quantum stanzas", async (file) => {
        const types = recipientStanzaTypes(await Bun.file(path.join(repositoryRoot, file)).text());
        expect(types.length).toBeGreaterThan(0);
        expect(types.filter((type) => type !== postQuantumStanza)).toEqual([]);
    });
});

describe("recipient stanza parser", () => {
    test("reads a post-quantum header", () => {
        const header = "age-encryption.org/v1\n-> mlkem768x25519 QUJD\nREVGRw";
        expect(recipientStanzaTypes(armor(header))).toEqual([postQuantumStanza]);
    });

    test("reports a classic stanza", () => {
        const header = "age-encryption.org/v1\n-> X25519 QUJD\nREVGRw";
        expect(recipientStanzaTypes(armor(header))).toEqual(["X25519"]);
    });

    test("reports every stanza of a mixed header", () => {
        const header =
            "age-encryption.org/v1\n-> mlkem768x25519 QUJD\nREVGRw\n-> X25519 QUJD\nREVGRw";
        expect(recipientStanzaTypes(armor(header))).toEqual([postQuantumStanza, "X25519"]);
    });

    test("rejects a binary file", () => {
        expect(() => recipientStanzaTypes("age-encryption.org/v1\n-> X25519 QUJD\n")).toThrow();
    });
});

describe("rendered chezmoi config", () => {
    const config = Bun.TOML.parse(renderInit()) as {
        age?: { identity?: string; recipient?: string };
        env?: Record<string, string>;
    };

    test("encrypts to a post-quantum recipient", () => {
        expect(config.age?.recipient).toStartWith("age1pq1");
    });

    test("sets AGE_PQC_REQUIRED to ALLOW_ONLY_DECRYPT", () => {
        expect(config.env?.AGE_PQC_REQUIRED).toBe("ALLOW_ONLY_DECRYPT");
    });
});
