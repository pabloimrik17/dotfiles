import { expect } from "bun:test";

// The MCP arrays plus any statement that follows them, up to the Claude Code check.
export function renderedMcpServers(rendered: string): string[] {
    const block = rendered.match(/^MCP_STDIO_SERVERS=\([\s\S]*?(?=^if ! command -v claude)/m)?.[0];
    expect(block).toBeDefined();
    const result = Bun.spawnSync(
        [
            "/bin/bash",
            "-c",
            `${block}\nprintf '%s\\n' "\${MCP_STDIO_SERVERS[@]}" "\${MCP_HTTP_SERVERS[@]}"`,
        ],
        { stdout: "pipe", stderr: "pipe" },
    );
    expect(result.exitCode, result.stderr.toString()).toBe(0);
    return result.stdout.toString().split("\n").filter(Boolean);
}
