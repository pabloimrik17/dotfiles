import { describe, expect, setDefaultTimeout, test } from "bun:test";
import { readFile } from "node:fs/promises";
import path from "node:path";

setDefaultTimeout(30_000);

const repositoryRoot = path.resolve(import.meta.dir, "..");
const docs = ["README.md", "docs/manual.html"];

function flatten(raw: string): string {
    return raw
        .replace(/<\/?[a-z][^>]*>/gi, "")
        .replaceAll("&lt;", "<")
        .replaceAll("&gt;", ">")
        .replaceAll("&amp;", "&")
        .replaceAll("`", "")
        .replace(/\s+/g, " ");
}

describe("agent-device Node note matches the installer's Node pin", () => {
    test("installer pins a Node that satisfies agent-device and sets it as nvm default", async () => {
        const script = await readFile(
            path.join(repositoryRoot, "run_onchange_install-packages.sh.tmpl"),
            "utf8",
        );
        const pin = script.match(/^NODE_VERSION="(\d+)\.\d+\.\d+"/m);
        expect(pin).not.toBeNull();
        expect(Number(pin![1])).toBeGreaterThanOrEqual(22);
        expect(script).toContain('nvm alias default "$NODE_VERSION"');
    });

    test.each(docs)(
        "%s does not claim the installer leaves an existing Node alone",
        async (file) => {
            const text = flatten(await readFile(path.join(repositoryRoot, file), "utf8"));
            const note = text.slice(text.indexOf("agent-device needs Node 22.12+"));
            expect(note).not.toMatch(/installer does not upgrade/i);
            expect(
                note
                    .split(/(?<=\.)\s/)
                    .slice(0, 4)
                    .join(" "),
            ).not.toContain("nvm install --lts");
        },
    );

    test.each(docs)("%s gives a command that re-runs the installer", async (file) => {
        const text = flatten(await readFile(path.join(repositoryRoot, file), "utf8"));
        const note = text.slice(text.indexOf("agent-device needs Node 22.12+"));
        expect(note).toMatch(/re-run the installer from the chezmoi source directory/);
        expect(note).toContain(
            "bash <(chezmoi execute-template < run_onchange_install-packages.sh.tmpl)",
        );
    });
});
