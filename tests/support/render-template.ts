import path from "node:path";

const repositoryRoot = path.resolve(import.meta.dir, "../..");

export const installerTemplate = path.join(repositoryRoot, "run_onchange_install-packages.sh.tmpl");

// --source makes .chezmoitemplates partials resolve from this checkout. Without it
// chezmoi reads them from ~/.local/share/chezmoi, which may hold older rows.
export function renderTemplate(
    file: string,
    data: Record<string, unknown>,
    env?: Record<string, string>,
): string {
    const result = Bun.spawnSync(
        [
            "chezmoi",
            "execute-template",
            "--source",
            repositoryRoot,
            "--config",
            "/dev/null",
            "--config-format",
            "toml",
            "--override-data",
            JSON.stringify(data),
            "--file",
            file,
        ],
        { cwd: repositoryRoot, env, stdin: "ignore", stdout: "pipe", stderr: "pipe" },
    );
    if (result.exitCode !== 0) throw new Error(result.stderr.toString());
    return result.stdout.toString();
}
