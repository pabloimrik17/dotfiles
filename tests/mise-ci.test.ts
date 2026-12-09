import { expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { installerTemplate, renderTemplate } from "./support/render-template";

const root = path.resolve(import.meta.dir, "..");
const read = (file: string) => readFileSync(path.join(root, file), "utf8");

type Step = { name?: string; uses?: string; run?: string; with?: Record<string, unknown> };
type Workflow = { jobs?: Record<string, { steps?: Step[] }> };
type Action = { runs?: { steps?: Step[] } };

const FIRST_FORMAT_5_READER = "2026.11.15";

function miseRow(machineType: string): string {
    const rendered = renderTemplate(installerTemplate, {
        machineType,
        chezmoi: { os: "darwin", arch: "amd64", destDir: "/home/test" },
    });
    const rows = rendered.match(/"mise\|[^"]+"/g) ?? [];
    expect(rows, machineType).toHaveLength(1);
    return rows[0].slice(1, -1).split("|")[1];
}

function repoFiles(dir: string): string[] {
    return readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((entry) => {
        const rel = path.join(dir, entry.name);
        return entry.isDirectory() ? repoFiles(rel) : [rel];
    });
}

// Every step under .github/ that installs mise, with the file it lives in.
function miseActionSteps(): { file: string; step: Step }[] {
    const found: { file: string; step: Step }[] = [];
    for (const file of repoFiles(".github").filter((name) => /\.ya?ml$/.test(name))) {
        const doc = Bun.YAML.parse(read(file)) as Workflow & Action;
        const jobSteps = Object.values(doc.jobs ?? {}).flatMap((job) => job.steps ?? []);
        for (const step of [...jobSteps, ...(doc.runs?.steps ?? [])]) {
            if (step.uses?.startsWith("jdx/mise-action@")) found.push({ file, step });
        }
    }
    return found;
}

function versionParts(version: string): number[] {
    return version.split(".").map(Number);
}

function atLeast(version: string, floor: string): boolean {
    const [a, b] = [versionParts(version), versionParts(floor)];
    for (let i = 0; i < Math.max(a.length, b.length); i++) {
        const diff = (a[i] ?? 0) - (b[i] ?? 0);
        if (diff !== 0) return diff > 0;
    }
    return true;
}

test("the mise row is the same on personal and work", () => {
    expect(miseRow("work")).toBe(miseRow("personal"));
});

test("every mise-action step installs the mise row's version without its revision suffix", () => {
    const frozen = miseRow("personal").replace(/_\d+$/, "");
    const steps = miseActionSteps();
    // ci.yml, pullfrog.yml, workflow-audit.yml and the osv-scan action: fewer means the scan missed one.
    expect(steps.length).toBeGreaterThanOrEqual(4);
    for (const { file, step } of steps) {
        expect(String(step.with?.version), file).toBe(frozen);
    }
});

test("the main job checks mise.lock right after installing mise", () => {
    const ci = Bun.YAML.parse(read(".github/workflows/ci.yml")) as Workflow;
    const steps = ci.jobs?.main?.steps ?? [];
    const install = steps.findIndex((step) => step.uses?.startsWith("jdx/mise-action@"));
    const check = steps.findIndex((step) => /^mise lock --check\s*$/m.test(step.run ?? ""));
    expect(install).toBeGreaterThan(-1);
    expect(check).toBeGreaterThan(install);
    // Nothing between the two may be another mise-action: the check reads the mise just installed.
    expect(
        steps.slice(install + 1, check).some((step) => step.uses?.startsWith("jdx/mise-action@")),
    ).toBe(false);
});

test("min_version reads the lock format", () => {
    const format = Number(read("mise.lock").match(/^lockfile_version = (\d+)$/m)?.[1]);
    const minVersion = read("mise.toml").match(/^min_version = "([^"]+)"$/m)?.[1];
    expect(format).toBeGreaterThan(0);
    expect(minVersion).toBeDefined();
    if (format >= 5) expect(atLeast(minVersion as string, FIRST_FORMAT_5_READER)).toBe(true);
});
