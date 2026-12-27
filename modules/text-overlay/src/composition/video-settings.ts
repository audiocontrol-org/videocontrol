import type { ParsedProject } from "@/parser/parse";

/** The name of the composition in Remotion */
export const COMPOSITION_ID = "TextOverlay";

/** What Remotion needs to know about a project's video. */
export function videoSettings({ project }: ParsedProject) {
  const { durationInFrames, fps, width, height } = project;
  return { durationInFrames, fps, width, height };
}
