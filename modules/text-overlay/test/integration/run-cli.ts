import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

// Playwright runs this as an ES module, which has no __dirname
const moduleRoot = fileURLToPath(new URL("../..", import.meta.url));

export interface CliResult {
  code: number | null;
  stdout: string;
  stderr: string;
}

/** Run a command in the directory of this module. */
export function runInModule(
  command: string,
  args: string[]
): Promise<CliResult> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd: moduleRoot });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => (stdout += String(chunk)));
    child.stderr.on("data", (chunk) => (stderr += String(chunk)));
    child.on("error", reject);
    child.on("close", (code) => resolve({ code, stdout, stderr }));
  });
}

/** Run `pnpm cli` as a user would. */
export function runCli(...args: string[]): Promise<CliResult> {
  return runInModule("pnpm", ["cli", ...args]);
}
