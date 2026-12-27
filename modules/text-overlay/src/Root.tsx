import { Composition } from "remotion";
import { OverlayComposition } from "@/composition/OverlayComposition";
import { parseProject } from "@/parser/parse";
import { SAMPLE_PROJECT } from "@/sample-project";

const sampleProject = parseProject(SAMPLE_PROJECT);

export const RemotionRoot: React.FC = () => (
  <Composition
    id="TextOverlay"
    component={OverlayComposition}
    defaultProps={{ project: sampleProject }}
    calculateMetadata={({ props }) => {
      const { durationInFrames, fps, width, height } = props.project.project;
      return { durationInFrames, fps, width, height };
    }}
  />
);
