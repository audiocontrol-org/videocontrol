import { spawn } from "node:child_process";
import * as path from "node:path";

const moduleRoot = path.resolve(__dirname, "../..");

export interface CliResult {
  code: number | null;
  stdout: string;
  stderr: string;
}

/** Run `pnpm cli` as a user would, with extra environment variables. */
export function runCliWithEnv(
  env: Record<string, string>,
  ...args: string[]
): Promise<CliResult> {
  return new Promise((resolve, reject) => {
    const child = spawn("pnpm", ["cli", ...args], {
      cwd: moduleRoot,
      env: { ...process.env, ...env },
    });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => (stdout += String(chunk)));
    child.stderr.on("data", (chunk) => (stderr += String(chunk)));
    child.on("error", reject);
    child.on("close", (code) => resolve({ code, stdout, stderr }));
  });
}

export function runCli(...args: string[]): Promise<CliResult> {
  return runCliWithEnv({}, ...args);
}
