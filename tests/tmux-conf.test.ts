import { expect, test } from "bun:test";
import { readFile } from "node:fs/promises";
import path from "node:path";

const conf = await readFile(path.resolve(import.meta.dir, "..", "dot_tmux.conf"), "utf8");
const lines = conf.split("\n");
const commands = lines.filter((line) => line.trim() && !line.trimStart().startsWith("#"));

test("no line sets the mouse option", () => {
    expect(commands.filter((line) => /\bmouse\b/.test(line))).toEqual([]);
});

test("the current window is not underlined, with a comment naming tmux 3.8 and catppuccin/tmux#608", () => {
    const index = lines.indexOf("set -g window-status-current-style nounderscore");
    expect(index).toBeGreaterThan(-1);
    const comment: string[] = [];
    for (let i = index - 1; i >= 0 && lines[i]!.startsWith("#"); i--) comment.unshift(lines[i]!);
    expect(comment.join(" ")).toContain("tmux 3.8");
    expect(comment.join(" ")).toContain("catppuccin/tmux#608");
});

test("nothing appends fill to the message styles", () => {
    expect(
        commands.filter((line) => /message(-command)?-style/.test(line) && /fill=/.test(line)),
    ).toEqual([]);
});

test("the plugin's run chain ends by re-setting the popup border accent", () => {
    const run = commands.find(
        (line) => line.startsWith("run -b") && line.includes("catppuccin.tmux"),
    );
    expect(run).toBeDefined();
    expect(run!.trimEnd().endsWith(`&& tmux set -g popup-border-style 'fg=#cba6f7'"`)).toBe(true);
});
