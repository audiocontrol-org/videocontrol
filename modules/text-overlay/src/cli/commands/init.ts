import * as fs from "node:fs";
import { DEFAULT_OUTPUT } from "@/render-formats";
import { SAMPLE_PROJECT } from "@/sample-project";

export interface InitOptions {
  output?: string;
}

export async function initCommand({ output }: InitOptions): Promise<void> {
  if (output === undefined) {
    console.log(SAMPLE_PROJECT);
    return;
  }

  // "wx" creates the file, and fails if anything already exists there
  try {
    fs.writeFileSync(output, SAMPLE_PROJECT, { flag: "wx" });
  } catch (err) {
    if (err instanceof Error && "code" in err && err.code === "EEXIST") {
      throw new Error(
        `File already exists: ${output}\nIt was not changed. Choose another path or remove the file first.`
      );
    }
    throw err;
  }
  console.log(`✅ Sample project file created: ${output}`);
  console.log("\nNext steps:");
  console.log(`  1. Edit ${output} with your overlay definitions`);
  console.log(`  2. Run: pnpm cli validate ${output}`);
  console.log(`  3. Run: pnpm cli render ${output} -o ${DEFAULT_OUTPUT}`);
}
