#!/usr/bin/env node

import { InvalidArgumentError, Option, program } from "commander";
import packageJson from "../../package.json";
import { renderCommand } from "./commands/render.js";
import { validateCommand } from "./commands/validate.js";
import { templatesCommand } from "./commands/templates.js";
import { initCommand } from "./commands/init.js";
import {
  DEFAULT_FORMAT,
  DEFAULT_OUTPUT,
  RENDER_FORMATS,
} from "@/render-formats";
import { errorReason } from "@/utils/error-reason";

function parseConcurrency(value: string): string {
  if (!/^[1-9]\d*$/.test(value)) {
    throw new InvalidArgumentError("Expected a whole number, 1 or greater.");
  }
  return value;
}

program
  .name("pnpm cli")
  .version(packageJson.version)
  .description("Generate text overlay videos from YAML definitions");

program
  .command("render <project>")
  .description("Render a text overlay video from a YAML project file")
  .option("-o, --output <path>", "Output file path", DEFAULT_OUTPUT)
  .addOption(
    new Option("--format <format>", "Output format")
      .choices(Object.keys(RENDER_FORMATS))
      .default(DEFAULT_FORMAT)
  )
  .option(
    "--range <start-end>",
    "Part of the project to render. A whole number is a frame, and an end " +
      "frame is included: 45-49 renders 5 frames. A value with a colon or a " +
      "decimal point is a time, and the range stops just before an end time: " +
      "0:45-1:00 renders exactly 15 seconds. 45.5 means 45.5 seconds."
  )
  .option(
    "--concurrency <n>",
    "Number of frames to render in parallel",
    parseConcurrency,
    "4"
  )
  .action(renderCommand);

program
  .command("validate <project>")
  .description("Validate a YAML project file without rendering")
  .action(validateCommand);

program
  .command("templates")
  .description("List available overlay templates")
  .action(templatesCommand);

program
  .command("init")
  .description("Generate a sample project file")
  .option("-o, --output <path>", "Output file path (defaults to stdout)")
  .action(initCommand);

program.parseAsync().catch((err: unknown) => {
  console.error(`Error: ${errorReason(err)}`);
  process.exitCode = 1;
});
