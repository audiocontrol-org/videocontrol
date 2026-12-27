import * as fs from "node:fs";
import { parseProject, type ParsedProject } from "@/parser/parse";

/** Read and parse a project file. Throws if either is not possible. */
export function loadProject(projectPath: string): ParsedProject {
  if (!fs.existsSync(projectPath)) {
    throw new Error(`Project file not found: ${projectPath}`);
  }
  return parseProject(fs.readFileSync(projectPath, "utf-8"));
}

/** Describe a project in a few lines. */
export function summarize({ project, overlays }: ParsedProject): string[] {
  return [
    `Project: ${project.name}`,
    `Resolution: ${project.width}x${project.height}`,
    `Duration: ${project.durationInFrames} frames @ ${project.fps}fps`,
    `Overlays: ${overlays.length}`,
  ];
}
