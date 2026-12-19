import { describe, expect, test } from "bun:test";
import path from "node:path";
import { renderTemplate } from "./support/render-template";

const template = path.resolve(import.meta.dir, "../dot_gitconfig.tmpl");

function coreSection(rendered: string): string[] {
    const lines = rendered.split("\n");
    const start = lines.findIndex((line) => line.trim() === "[core]");
    const rest = lines.slice(start + 1);
    const end = rest.findIndex((line) => line.trim().startsWith("["));
    return end === -1 ? rest : rest.slice(0, end);
}

describe("dot_gitconfig.tmpl", () => {
    const rendered = renderTemplate(template, { name: "Test", email: "test@example.com" });
    const core = coreSection(rendered);

    test("does not pin core.editor", () => {
        expect(core.some((line) => /^\s*editor\s*=/.test(line))).toBe(false);
    });

    test("keeps the other core settings", () => {
        const text = core.join("\n");
        expect(text).toMatch(/autocrlf\s*=\s*input/);
        expect(text).toMatch(/excludesfile\s*=/);
        expect(text).toMatch(/pager\s*=\s*delta/);
    });
});
