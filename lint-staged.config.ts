import { existsSync } from "node:fs";
import path from "node:path";
import type { Configuration } from "lint-staged";

const WORKFLOW_FILES = /^\.github\/workflows\/[^/]+\.ya?ml$/;

function toRelativePath(filename: string): string {
    return path.relative(process.cwd(), filename).replace(/\\/g, "/");
}

/** lint-staged splits commands with string-argv, which has no escapes: quote with the character the path lacks. */
function quoted(filename: string): string {
    if (!existsSync(filename)) {
        throw new Error(
            String.raw`lint-staged passed a path that does not exist (it rewrites "\" in names): ${filename}`,
        );
    }
    const quote = filename.includes("'") ? '"' : "'";
    if (filename.includes(quote)) {
        throw new Error(`Cannot pass a path containing both ' and " to lint-staged: ${filename}`);
    }
    return `${quote}${filename}${quote}`;
}

/** `command` with the matching staged files appended as absolute paths (never read as options), or no task when none match. */
function forStaged(pattern: RegExp, command: string, filenames: readonly string[]): string[] {
    const matched = filenames.filter((filename) => pattern.test(toRelativePath(filename)));
    if (matched.length === 0) return [];
    return [`${command} ${matched.map(quoted).join(" ")}`];
}

export default {
    // A key's commands run in order, so the workflow checks read what oxfmt wrote.
    "*": [
        "oxfmt --no-error-on-unmatched-pattern --ignore-path .oxfmtignore",
        (filenames: readonly string[]): string[] => [
            ...forStaged(WORKFLOW_FILES, "mise x -- zizmor --offline", filenames),
            // No shellcheck: actionlint 1.7.12 can deadlock on it (rhysd/actionlint#650); CI runs it.
            ...forStaged(WORKFLOW_FILES, "mise x -- actionlint -shellcheck= -pyflakes=", filenames),
        ],
    ],
    "renovate.json": "bunx --package renovate@44.239.1 renovate-config-validator --strict",
    // global (function ignores the file list): runs once per commit touching
    // JS surface; audit = new-only ratchet on changed files
    "*.{ts,js,json,jsonc}": () => "bunx fallow audit",
} satisfies Configuration;
