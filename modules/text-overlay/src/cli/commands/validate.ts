import { loadProject, summarize } from "@/cli/load-project";
import { overlayName } from "@/utils/overlay-name";

const MAX_TITLE_LENGTH = 30;

function shorten(text: string): string {
  return text.length > MAX_TITLE_LENGTH
    ? `${text.slice(0, MAX_TITLE_LENGTH)}...`
    : text;
}

export async function validateCommand(projectPath: string): Promise<void> {
  const project = loadProject(projectPath);

  console.log("✅ Validation passed\n");
  summarize(project).forEach((line) => console.log(line));
  console.log("\nOverlays:");
  project.overlays.forEach((overlay, index) => {
    const name = overlayName(overlay.id, index);
    const title = shorten(overlay.title ?? "");
    const frames = `${overlay.inFrame}-${overlay.outFrame}`;
    console.log(`  [${overlay.type}] ${name}: "${title}" (frames ${frames})`);
  });
}
