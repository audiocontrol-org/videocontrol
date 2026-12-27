import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { randomUUID } from "node:crypto";
import { spawn } from "node:child_process";
import { loadProject, summarize } from "@/cli/load-project";
import { COMPOSITION_ID } from "@/composition/video-settings";
import { formatArguments, type RenderFormatName } from "@/render-formats";
import { errorReason } from "@/utils/error-reason";
import { parseRange } from "@/utils/range";

export interface RenderOptions {
  output: string;
  format: RenderFormatName;
  range?: string;
  concurrency: string;
}

/** Where one render writes the project it passes to Remotion. */
export function propsFilePath(): string {
  return path.join(os.tmpdir(), `remotion-props-${randomUUID()}.json`);
}

export async function renderCommand(
  projectPath: string,
  options: RenderOptions
): Promise<void> {
  const project = loadProject(projectPath);
  const { fps, durationInFrames } = project.project;
  const range =
    options.range !== undefined
      ? parseRange(options.range, fps, durationInFrames)
      : undefined;

  console.log("📹 Rendering");
  summarize(project).forEach((line) => console.log(`   ${line}`));

  // Build remotion render command
  const args: string[] = ["remotion", "render"];

  args.push(COMPOSITION_ID);

  // Output path
  const outputPath = path.resolve(options.output);
  args.push("--output", outputPath);

  args.push(...formatArguments(options.format));

  // Frame range
  if (range) {
    args.push("--frames", `${range.startFrame}-${range.endFrame}`);
  }

  // Concurrency
  args.push("--concurrency", options.concurrency);

  // Write project data to temp file to avoid shell escaping issues
  // "wx" fails rather than overwriting a file that is already there
  const propsFile = propsFilePath();
  fs.writeFileSync(propsFile, JSON.stringify({ project }), { flag: "wx" });
  args.push("--props", propsFile);

  console.log(`\n🎬 Starting render...`);

  // Execute render without shell to avoid escaping issues
  const remotion = spawn("npx", args, {
    stdio: "inherit",
  });

  const cleanup = () => {
    try {
      fs.unlinkSync(propsFile);
    } catch (err) {
      console.warn(
        `Warning: could not delete ${propsFile}: ${errorReason(err)}`
      );
    }
  };

  remotion.on("close", (code) => {
    cleanup();
    if (code === 0) {
      console.log(`\n✅ Render complete: ${outputPath}`);
    } else {
      console.error(`\n❌ Render failed with code ${code}`);
      process.exit(code ?? 1);
    }
  });

  remotion.on("error", (err) => {
    cleanup();
    console.error("Failed to start render:", err.message);
    process.exit(1);
  });
}
