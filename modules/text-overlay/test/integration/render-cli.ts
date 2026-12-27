import * as fs from "node:fs";
import * as path from "node:path";
import { runCli } from "./run-cli";

/** Renders running at once. Each starts a bundler and a browser. */
const PARALLEL_RENDERS = 3;

function createLimiter(limit: number) {
  let free = limit;
  const waiting: (() => void)[] = [];
  return async <T>(task: () => Promise<T>): Promise<T> => {
    if (free > 0) {
      free--;
    } else {
      await new Promise<void>((resolve) => waiting.push(resolve));
    }
    try {
      return await task();
    } finally {
      const next = waiting.shift();
      if (next) {
        next();
      } else {
        free++;
      }
    }
  };
}

/** A name that suits the format: PNG images go to a directory. */
function outputName(options: string[]): string {
  if (options.includes("--format=png-sequence")) return "out";
  return options.includes("--format=webm") ? "out.webm" : "out.mov";
}

/**
 * Run `pnpm cli render` on projects written below the directory. `attempt`
 * reports what happened; `render` expects success and returns the output's path.
 */
export function createRenderer(directory: string) {
  const limited = createLimiter(PARALLEL_RENDERS);
  let renders = 0;

  const attempt = async (project: string, ...options: string[]) => {
    const own = path.join(directory, String(++renders));
    fs.mkdirSync(own);
    const projectFile = path.join(own, "project.yaml");
    const output = path.join(own, outputName(options));
    fs.writeFileSync(projectFile, project);

    const result = await limited(() =>
      runCli("render", projectFile, "-o", output, ...options)
    );
    return { result, output };
  };

  const render = async (
    project: string,
    ...options: string[]
  ): Promise<string> => {
    const { result, output } = await attempt(project, ...options);
    if (result.code !== 0) {
      throw new Error(
        `render exited with ${result.code}:\n${result.stdout}\n${result.stderr}`
      );
    }
    return output;
  };

  return { attempt, render };
}
